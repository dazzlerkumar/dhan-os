import { asc, desc, eq, lte } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { salaryHistory, salaryPartitions, salarySettings } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { parseDecimalToPaise } from "@/lib/net-worth";
import { getEffectiveMonthStart } from "@/lib/salary-sync";
import {
  createSalaryPartitionSchema,
  updateSalarySettingsSchema,
} from "@/lib/validations/salary-partitions";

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

  const currentMonthStart = getEffectiveMonthStart();
  const [[latestHistory], [settingsRow], partitions] = await Promise.all([
    db
      .select({
        monthlySalary: salaryHistory.monthlySalary,
        effectiveFrom: salaryHistory.effectiveFrom,
      })
      .from(salaryHistory)
      .where(lte(salaryHistory.effectiveFrom, currentMonthStart))
      .orderBy(desc(salaryHistory.effectiveFrom))
      .limit(1),
    db
      .select({ monthlySalary: salarySettings.monthlySalary })
      .from(salarySettings)
      .where(eq(salarySettings.singleton, true))
      .limit(1),
    db
      .select({
        id: salaryPartitions.id,
        name: salaryPartitions.name,
        amount: salaryPartitions.amount,
        kind: salaryPartitions.kind,
        isExpensePartition: salaryPartitions.isExpensePartition,
        color: salaryPartitions.color,
        sortOrder: salaryPartitions.sortOrder,
        active: salaryPartitions.active,
      })
      .from(salaryPartitions)
      .orderBy(asc(salaryPartitions.sortOrder), asc(salaryPartitions.id)),
  ]);

  const fallbackSalary = settingsRow?.monthlySalary ?? "0.00";
  const salarySource = latestHistory
    ? "salary_history"
    : parseDecimalToPaise(fallbackSalary) > BigInt(0)
      ? "settings"
      : "none";

  return NextResponse.json(
    {
      monthlySalary: latestHistory?.monthlySalary ?? fallbackSalary,
      salarySource,
      effectiveFrom: latestHistory?.effectiveFrom ?? null,
      partitions,
    },
    { status: 200 },
  );
}

export async function PATCH(request: Request) {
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

  const parsed = updateSalarySettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Validation failed" },
      { status: 400 },
    );
  }

  const [managedSalary] = await db
    .select({ id: salaryHistory.id })
    .from(salaryHistory)
    .where(lte(salaryHistory.effectiveFrom, getEffectiveMonthStart()))
    .limit(1);

  if (managedSalary) {
    return NextResponse.json(
      {
        error:
          "Monthly salary is managed in Net Worth → Salary History. Update it there instead.",
      },
      { status: 409 },
    );
  }

  const [existing] = await db
    .select({ id: salarySettings.id })
    .from(salarySettings)
    .where(eq(salarySettings.singleton, true))
    .limit(1);

  if (existing) {
    const [updated] = await db
      .update(salarySettings)
      .set({
        monthlySalary: parsed.data.monthlySalary,
        updatedAt: new Date(),
      })
      .where(eq(salarySettings.id, existing.id))
      .returning({ monthlySalary: salarySettings.monthlySalary });
    return NextResponse.json(updated, { status: 200 });
  }

  const [created] = await db
    .insert(salarySettings)
    .values({
      singleton: true,
      monthlySalary: parsed.data.monthlySalary,
    })
    .returning({ monthlySalary: salarySettings.monthlySalary });

  return NextResponse.json(created, { status: 200 });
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

  const parsed = createSalaryPartitionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Validation failed" },
      { status: 400 },
    );
  }

  const data = parsed.data;

  if (data.isExpensePartition) {
    await db
      .update(salaryPartitions)
      .set({ isExpensePartition: false, updatedAt: new Date() })
      .where(eq(salaryPartitions.isExpensePartition, true));
  }

  let sortOrder = data.sortOrder;
  if (sortOrder === undefined) {
    const [maxRow] = await db
      .select({ maxOrder: salaryPartitions.sortOrder })
      .from(salaryPartitions)
      .orderBy(desc(salaryPartitions.sortOrder))
      .limit(1);
    sortOrder = maxRow ? maxRow.maxOrder + 1 : 0;
  }

  const [created] = await db
    .insert(salaryPartitions)
    .values({
      name: data.name,
      amount: data.amount,
      kind: data.isExpensePartition ? "expense" : (data.kind ?? "expense"),
      isExpensePartition: data.isExpensePartition,
      color: data.color ?? null,
      sortOrder,
      active: true,
    })
    .returning({
      id: salaryPartitions.id,
      name: salaryPartitions.name,
      amount: salaryPartitions.amount,
      kind: salaryPartitions.kind,
      isExpensePartition: salaryPartitions.isExpensePartition,
      color: salaryPartitions.color,
      sortOrder: salaryPartitions.sortOrder,
      active: salaryPartitions.active,
    });

  return NextResponse.json(created, { status: 201 });
}
