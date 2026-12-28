import { desc } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { apiTokens } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { generateApiToken, hashApiToken } from "@/lib/tokens";
import { createTokenSchema } from "@/lib/validations/token";

export async function GET() {
  let session: unknown;
  try {
    session = await getSession();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const rows = await db
      .select({
        id: apiTokens.id,
        label: apiTokens.label,
        lastUsedAt: apiTokens.lastUsedAt,
        createdAt: apiTokens.createdAt,
      })
      .from(apiTokens)
      .orderBy(desc(apiTokens.createdAt), desc(apiTokens.id));

    return NextResponse.json(rows, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Failed to load API tokens" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  let session: unknown;
  try {
    session = await getSession();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createTokenSchema.safeParse(body);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message || "Validation failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  try {
    const rawToken = generateApiToken();
    const tokenHash = hashApiToken(rawToken);

    const [created] = await db
      .insert(apiTokens)
      .values({
        label: parsed.data.label,
        tokenHash,
      })
      .returning({
        id: apiTokens.id,
        label: apiTokens.label,
        lastUsedAt: apiTokens.lastUsedAt,
        createdAt: apiTokens.createdAt,
      });

    return NextResponse.json(
      {
        id: created.id,
        label: created.label,
        token: rawToken,
        lastUsedAt: created.lastUsedAt,
        createdAt: created.createdAt,
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to create API token" },
      { status: 500 },
    );
  }
}
