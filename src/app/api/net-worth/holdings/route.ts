import { asc, desc } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { holdings } from "@/db/schema";
import { getSession } from "@/lib/auth";
import {
  getCurrentMonthIST,
  isTimestampBeforeMonth,
  maskAccountLabel,
} from "@/lib/net-worth";
import { createHoldingSchema } from "@/lib/validations/net-worth";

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

  const currentMonth = getCurrentMonthIST();
  const rows = await db
    .select()
    .from(holdings)
    .orderBy(asc(holdings.assetClass), desc(holdings.amount), asc(holdings.id));

  return NextResponse.json(
    rows.map((row) => ({
      ...row,
      updatedAt: row.updatedAt.toISOString(),
      isStale: isTimestampBeforeMonth(row.updatedAt, currentMonth),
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

  const parsed = createHoldingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Validation failed" },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const currentMonth = getCurrentMonthIST();

  const [created] = await db
    .insert(holdings)
    .values({
      assetClass: data.assetClass,
      institution: data.institution,
      instrument: maskAccountLabel(data.instrument),
      amount: data.amount,
      monthlySip: data.monthlySip ?? null,
      updatedAt: new Date(),
    })
    .returning();

  return NextResponse.json(
    {
      ...created,
      updatedAt: created.updatedAt.toISOString(),
      isStale: isTimestampBeforeMonth(created.updatedAt, currentMonth),
    },
    { status: 201 },
  );
}
