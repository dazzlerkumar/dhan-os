import { NextResponse } from "next/server";
import { getSession, hasAdminUser } from "@/lib/auth";

export async function GET() {
  try {
    const [hasAdmin, session] = await Promise.all([
      hasAdminUser(),
      getSession(),
    ]);

    return NextResponse.json(
      {
        needsSetup: !hasAdmin,
        authenticated: Boolean(session),
        user: session ? { email: session.email } : null,
      },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to check authentication status" },
      { status: 500 },
    );
  }
}
