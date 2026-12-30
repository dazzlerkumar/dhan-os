import { and, eq, ne } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { salaryHistory } from "@/db/schema";
import { getSession } from "@/lib/auth";
import {
  computeShortMonthLabel,
  isPgUniqueViolation,
  parsePgSerialId,
} from "@/lib/net-worth";
import { syncSalarySettingsFromHistory } from "@/lib/salary-sync";
import { updateSalaryHistorySchema } from "@/lib/validations/net-worth";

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
    return NextResponse.json(
      { error: "Invalid salary history ID" },
      { status: 400 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = updateSalaryHistorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Validation failed" },
      { status: 400 },
    );
  }

  const data = parsed.data;
  if (data.effectiveFrom !== undefined) {
    const [duplicate] = await db
      .select({ id: salaryHistory.id })
      .from(salaryHistory)
      .where(
        and(
          eq(salaryHistory.effectiveFrom, data.effectiveFrom),
          ne(salaryHistory.id, id),
        ),
      )
      .limit(1);
    if (duplicate) {
      return NextResponse.json(
        {
          error: `A salary entry for ${computeShortMonthLabel(data.effectiveFrom)} already exists.`,
        },
        { status: 409 },
      );
    }
  }

  const updateSet: {
    effectiveFrom?: string;
    monthlySalary?: string;
    label?: string | null;
    note?: string | null;
    updatedAt: Date;
  } = { updatedAt: new Date() };

  if (data.effectiveFrom !== undefined) {
    updateSet.effectiveFrom = data.effectiveFrom;
  }
  if (data.monthlySalary !== undefined) {
    updateSet.monthlySalary = data.monthlySalary;
  }
  if (data.label !== undefined) updateSet.label = data.label?.trim() || null;
  if (data.note !== undefined) updateSet.note = data.note?.trim() || null;

  try {
    const [updated] = await db
      .update(salaryHistory)
      .set(updateSet)
      .where(eq(salaryHistory.id, id))
      .returning();

    if (!updated) {
      return NextResponse.json(
        { error: "Salary history entry not found" },
        { status: 404 },
      );
    }

    await syncSalarySettingsFromHistory();

    return NextResponse.json(
      {
        ...updated,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
      { status: 200 },
    );
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      return NextResponse.json(
        { error: "A salary entry for that month already exists." },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { error: "Failed to update salary entry" },
      { status: 500 },
    );
  }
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
    return NextResponse.json(
      { error: "Invalid salary history ID" },
      { status: 400 },
    );
  }

  try {
    const [deleted] = await db
      .delete(salaryHistory)
      .where(eq(salaryHistory.id, id))
      .returning({ id: salaryHistory.id });

    if (!deleted) {
      return NextResponse.json(
        { error: "Salary history entry not found" },
        { status: 404 },
      );
    }

    await syncSalarySettingsFromHistory();

    return NextResponse.json({ ok: true, id: deleted.id }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Failed to delete salary entry" },
      { status: 500 },
    );
  }
}
