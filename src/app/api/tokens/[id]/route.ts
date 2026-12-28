import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { apiTokens } from "@/db/schema";
import { getSession } from "@/lib/auth";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function DELETE(_request: Request, context: RouteContext) {
  let session: unknown;
  try {
    session = await getSession();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!/^\d+$/.test(id)) {
    return NextResponse.json({ error: "Invalid token ID" }, { status: 400 });
  }

  const tokenId = Number.parseInt(id, 10);
  if (tokenId <= 0) {
    return NextResponse.json({ error: "Invalid token ID" }, { status: 400 });
  }

  try {
    const [deleted] = await db
      .delete(apiTokens)
      .where(eq(apiTokens.id, tokenId))
      .returning({ id: apiTokens.id });

    if (!deleted) {
      return NextResponse.json({ error: "Token not found" }, { status: 404 });
    }

    return NextResponse.json(
      { deleted: true, id: deleted.id },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to revoke API token" },
      { status: 500 },
    );
  }
}
