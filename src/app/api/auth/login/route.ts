import { eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import {
  createSession,
  LOCKOUT_DURATION_MS,
  MAX_FAILED_ATTEMPTS,
  setSessionCookie,
} from "@/lib/auth";
import { verifyPassword } from "@/lib/password";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validations/auth";

const LOGIN_IP_LIMIT = 10;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;

const DUMMY_PASSWORD_HASH =
  "scrypt$00000000000000000000000000000000$" +
  "0000000000000000000000000000000000000000000000000000000000000000" +
  "0000000000000000000000000000000000000000000000000000000000000000";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const ipLimit = checkRateLimit(
    `login:ip:${ip}`,
    LOGIN_IP_LIMIT,
    LOGIN_WINDOW_MS,
  );
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: "Too many sign-in attempts. Try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(ipLimit.retryAfterSeconds) },
      },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message || "Validation failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  try {
    const [user] = await db
      .select({
        id: users.id,
        email: users.email,
        passwordHash: users.passwordHash,
        failedAttempts: users.failedAttempts,
        lockedUntil: users.lockedUntil,
      })
      .from(users)
      .where(eq(users.email, parsed.data.email))
      .limit(1);

    if (!user) {
      await verifyPassword(parsed.data.password, DUMMY_PASSWORD_HASH);
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 },
      );
    }

    const now = new Date();
    if (user.lockedUntil && user.lockedUntil > now) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((user.lockedUntil.getTime() - now.getTime()) / 1000),
      );
      const minutes = Math.ceil(retryAfterSeconds / 60);
      return NextResponse.json(
        {
          error: `Too many failed attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(retryAfterSeconds) },
        },
      );
    }

    const isValid = await verifyPassword(
      parsed.data.password,
      user.passwordHash,
    );

    if (!isValid) {
      const nowIso = now.toISOString();
      const lockUntilIso = new Date(
        now.getTime() + LOCKOUT_DURATION_MS,
      ).toISOString();
      const nextAttemptsExpr = sql<number>`CASE WHEN ${users.lockedUntil} IS NOT NULL AND ${users.lockedUntil} <= ${nowIso}::timestamp THEN 1 ELSE ${users.failedAttempts} + 1 END`;
      const [updated] = await db
        .update(users)
        .set({
          failedAttempts: nextAttemptsExpr,
          lockedUntil: sql<Date | null>`CASE WHEN (${nextAttemptsExpr}) >= ${MAX_FAILED_ATTEMPTS} THEN ${lockUntilIso}::timestamp ELSE NULL END`,
          updatedAt: now,
        })
        .where(eq(users.id, user.id))
        .returning({ lockedUntil: users.lockedUntil });

      if (updated?.lockedUntil && updated.lockedUntil > now) {
        return NextResponse.json(
          {
            error: "Too many failed attempts. Try again in 15 minutes.",
          },
          {
            status: 429,
            headers: {
              "Retry-After": String(Math.ceil(LOCKOUT_DURATION_MS / 1000)),
            },
          },
        );
      }

      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 },
      );
    }

    if (user.failedAttempts > 0 || user.lockedUntil) {
      await db
        .update(users)
        .set({
          failedAttempts: 0,
          lockedUntil: null,
          updatedAt: now,
        })
        .where(eq(users.id, user.id));
    }

    const session = await createSession(user.id);
    await setSessionCookie(session.token, session.expiresAt);

    return NextResponse.json(
      { user: { id: user.id, email: user.email } },
      { status: 200 },
    );
  } catch {
    return NextResponse.json({ error: "Failed to sign in" }, { status: 500 });
  }
}
