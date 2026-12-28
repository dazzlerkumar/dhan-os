import { eq } from "drizzle-orm";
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
import { loginSchema } from "@/lib/validations/auth";

const DUMMY_PASSWORD_HASH =
  "scrypt$00000000000000000000000000000000$" +
  "0000000000000000000000000000000000000000000000000000000000000000" +
  "0000000000000000000000000000000000000000000000000000000000000000";

export async function POST(request: Request) {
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
      const baseAttempts =
        user.lockedUntil && user.lockedUntil <= now ? 0 : user.failedAttempts;
      const nextAttempts = baseAttempts + 1;
      const shouldLock = nextAttempts >= MAX_FAILED_ATTEMPTS;
      const lockedUntil = shouldLock
        ? new Date(now.getTime() + LOCKOUT_DURATION_MS)
        : null;

      await db
        .update(users)
        .set({
          failedAttempts: nextAttempts,
          lockedUntil,
          updatedAt: now,
        })
        .where(eq(users.id, user.id));

      if (shouldLock) {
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
