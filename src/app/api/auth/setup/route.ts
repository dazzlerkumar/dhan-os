import { NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { createSession, hasAdminUser, setSessionCookie } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { setupSchema } from "@/lib/validations/auth";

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
