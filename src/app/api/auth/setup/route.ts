import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { createSession, hasAdminUser, setSessionCookie } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { setupSchema } from "@/lib/validations/auth";

const SETUP_IP_LIMIT = 5;
const SETUP_WINDOW_MS = 15 * 60 * 1000;

function matchesSecret(provided: string, expected: string): boolean {
  const providedDigest = createHash("sha256").update(provided).digest();
  const expectedDigest = createHash("sha256").update(expected).digest();
  return timingSafeEqual(providedDigest, expectedDigest);
}

function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }
  const directCode = "code" in error ? error.code : undefined;
  const cause = "cause" in error ? error.cause : undefined;
  const causeCode =
    typeof cause === "object" && cause !== null && "code" in cause
      ? cause.code
      : undefined;
  return directCode === "23505" || causeCode === "23505";
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const ipLimit = checkRateLimit(
    `setup:ip:${ip}`,
    SETUP_IP_LIMIT,
    SETUP_WINDOW_MS,
  );
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: "Too many setup attempts. Try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(ipLimit.retryAfterSeconds) },
      },
    );
  }

  const configuredSecret = process.env.SETUP_SECRET?.trim() || "";
  if (process.env.NODE_ENV === "production" && !configuredSecret) {
    return NextResponse.json(
      { error: "Setup is disabled until SETUP_SECRET is configured." },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = setupSchema.safeParse(body);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message || "Validation failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  if (configuredSecret) {
    const providedSecret = parsed.data.setupSecret ?? "";
    if (!providedSecret || !matchesSecret(providedSecret, configuredSecret)) {
      return NextResponse.json(
        { error: "Invalid setup secret." },
        { status: 403 },
      );
    }
  }

  try {
    const alreadyInitialized = await hasAdminUser();
    if (alreadyInitialized) {
      return NextResponse.json(
        { error: "Admin account is already configured." },
        { status: 409 },
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);

    const [createdUser] = await db
      .insert(users)
      .values({
        email: parsed.data.email,
        passwordHash,
        singleton: true,
      })
      .returning({
        id: users.id,
        email: users.email,
      });

    const session = await createSession(createdUser.id);
    await setSessionCookie(session.token, session.expiresAt);

    return NextResponse.json(
      { user: { id: createdUser.id, email: createdUser.email } },
      { status: 201 },
    );
  } catch (error: unknown) {
    if (isUniqueViolation(error)) {
      return NextResponse.json(
        { error: "Admin account is already configured." },
        { status: 409 },
      );
    }

    return NextResponse.json(
      { error: "Failed to complete setup" },
      { status: 500 },
    );
  }
}
