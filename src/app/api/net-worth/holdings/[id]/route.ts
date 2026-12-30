import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { holdings } from "@/db/schema";
import { getSession } from "@/lib/auth";
import {
  getCurrentMonthIST,
  isTimestampBeforeMonth,
  maskAccountLabel,
  parsePgSerialId,
} from "@/lib/net-worth";
import { updateHoldingSchema } from "@/lib/validations/net-worth";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  let session: unknown;
  try {
    session = await getSession();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: rawId } = await context.params;
  const id = parsePgSerialId(rawId);
  if (!id) {
    return NextResponse.json({ error: "Invalid holding ID" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = updateHoldingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Validation failed" },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const updateSet: {
    assetClass?: "savings" | "fd_rd" | "mutual_fund" | "stock";
    institution?: string;
    instrument?: string;
    amount?: string;
    monthlySip?: string | null;
    updatedAt: Date;
  } = { updatedAt: new Date() };

  if (data.assetClass !== undefined) updateSet.assetClass = data.assetClass;
  if (data.institution !== undefined) updateSet.institution = data.institution;
  if (data.instrument !== undefined) {
    updateSet.instrument = maskAccountLabel(data.instrument);
  }
  if (data.amount !== undefined) updateSet.amount = data.amount;
  if (data.monthlySip !== undefined) updateSet.monthlySip = data.monthlySip;

  const [updated] = await db
    .update(holdings)
    .set(updateSet)
    .where(eq(holdings.id, id))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Holding not found" }, { status: 404 });
  }

  return NextResponse.json(
    {
      ...updated,
      updatedAt: updated.updatedAt.toISOString(),
      isStale: isTimestampBeforeMonth(updated.updatedAt, getCurrentMonthIST()),
    },
    { status: 200 },
  );
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  let session: unknown;
  try {
    session = await getSession();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: rawId } = await context.params;
  const id = parsePgSerialId(rawId);
  if (!id) {
    return NextResponse.json({ error: "Invalid holding ID" }, { status: 400 });
  }

  const [deleted] = await db
    .delete(holdings)
    .where(eq(holdings.id, id))
    .returning({ id: holdings.id });

  if (!deleted) {
    return NextResponse.json({ error: "Holding not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true, id: deleted.id }, { status: 200 });
}
