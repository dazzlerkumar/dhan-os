import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { holdings, netWorthFlows } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { maskAccountLabel } from "@/lib/net-worth";
import { createFlowSchema } from "@/lib/validations/net-worth";
import type { AssetClass } from "@/types/net-worth";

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

  const rows = await db
    .select()
    .from(netWorthFlows)
    .orderBy(desc(netWorthFlows.date), desc(netWorthFlows.id));

  return NextResponse.json(
    rows.map((row) => ({
      ...row,
      createdAt: row.createdAt.toISOString(),
    })),
    { status: 200 },
  );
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

  const parsed = createFlowSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Validation failed" },
      { status: 400 },
    );
  }

  const data = parsed.data;
  let holdingId: number | null = null;
  let sourceLabel = data.sourceLabel?.trim()
    ? maskAccountLabel(data.sourceLabel)
    : "";
  let assetClass: AssetClass | null = data.assetClass ?? null;

  if (data.holdingId) {
    const [holding] = await db
      .select({
        id: holdings.id,
        institution: holdings.institution,
        instrument: holdings.instrument,
        assetClass: holdings.assetClass,
      })
      .from(holdings)
      .where(eq(holdings.id, data.holdingId))
      .limit(1);

    if (!holding) {
      return NextResponse.json(
        { error: "Selected holding not found" },
        { status: 400 },
      );
    }

    holdingId = holding.id;
    sourceLabel = maskAccountLabel(
      `${holding.institution} · ${holding.instrument}`,
    );
    assetClass = holding.assetClass;
  }

  if (!sourceLabel) {
    return NextResponse.json(
      { error: "Select a holding or enter a source/destination label" },
      { status: 400 },
    );
  }

  const [created] = await db
    .insert(netWorthFlows)
    .values({
      date: data.date,
      direction: data.direction,
      amount: data.amount,
      purpose: data.purpose,
      holdingId,
      sourceLabel,
      assetClass,
      note: data.note?.trim() || null,
    })
    .returning();

  return NextResponse.json(
    {
      ...created,
      createdAt: created.createdAt.toISOString(),
    },
    { status: 201 },
  );
}
