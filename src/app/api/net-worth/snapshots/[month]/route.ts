import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { netWorthSnapshots } from "@/db/schema";
import { getSession } from "@/lib/auth";
import {
  normalizeMonthToFirstDay,
  subtractDecimalStrings,
  sumDecimalStrings,
} from "@/lib/net-worth";
import { updateSnapshotSchema } from "@/lib/validations/net-worth";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ month: string }> },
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

  const { month: rawMonth } = await context.params;
  const month = normalizeMonthToFirstDay(rawMonth);
  if (!month) {
    return NextResponse.json(
      { error: "Invalid month parameter. Expected YYYY-MM or YYYY-MM-01" },
      { status: 400 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = updateSnapshotSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Validation failed" },
      { status: 400 },
    );
  }

  const [existing] = await db
    .select()
    .from(netWorthSnapshots)
    .where(eq(netWorthSnapshots.month, month))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Snapshot not found" }, { status: 404 });
  }

  const data = parsed.data;
  const savingsTotal = data.savingsTotal ?? existing.savingsTotal;
  const fdRdTotal = data.fdRdTotal ?? existing.fdRdTotal;
  const mfTotal = data.mfTotal ?? existing.mfTotal;
  const stocksTotal = data.stocksTotal ?? existing.stocksTotal;
  const liabilitiesTotal = data.liabilitiesTotal ?? existing.liabilitiesTotal;

  const total = sumDecimalStrings([
    savingsTotal,
    fdRdTotal,
    mfTotal,
    stocksTotal,
  ]);
  const netWorth = subtractDecimalStrings(total, liabilitiesTotal);

  const [updated] = await db
    .update(netWorthSnapshots)
    .set({
      savingsTotal,
      fdRdTotal,
      mfTotal,
      stocksTotal,
      total,
      liabilitiesTotal,
      netWorth,
      remarks:
        data.remarks !== undefined
          ? data.remarks?.trim() || null
          : existing.remarks,
      source: "manual_edit",
      updatedAt: new Date(),
    })
    .where(eq(netWorthSnapshots.id, existing.id))
    .returning();

  return NextResponse.json(
    {
      ...updated,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    },
    { status: 200 },
  );
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ month: string }> },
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

  const { month: rawMonth } = await context.params;
  const month = normalizeMonthToFirstDay(rawMonth);
  if (!month) {
    return NextResponse.json(
      { error: "Invalid month parameter. Expected YYYY-MM or YYYY-MM-01" },
      { status: 400 },
    );
  }

  const [deleted] = await db
    .delete(netWorthSnapshots)
    .where(eq(netWorthSnapshots.month, month))
    .returning({ id: netWorthSnapshots.id, month: netWorthSnapshots.month });

  if (!deleted) {
    return NextResponse.json({ error: "Snapshot not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true, month: deleted.month }, { status: 200 });
}
