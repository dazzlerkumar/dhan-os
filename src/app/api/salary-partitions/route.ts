import { asc, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { salaryPartitions, salarySettings } from "@/db/schema";
import { getSession } from "@/lib/auth";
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

  const [settingsRow] = await db
    .select({ monthlySalary: salarySettings.monthlySalary })
    .from(salarySettings)
    .where(eq(salarySettings.singleton, true))
    .limit(1);

  const partitions = await db
    .select({
      id: salaryPartitions.id,
      name: salaryPartitions.name,
      amount: salaryPartitions.amount,
      isExpensePartition: salaryPartitions.isExpensePartition,
      color: salaryPartitions.color,
      sortOrder: salaryPartitions.sortOrder,
      active: salaryPartitions.active,
    })
    .from(salaryPartitions)
    .orderBy(asc(salaryPartitions.sortOrder), asc(salaryPartitions.id));

  return NextResponse.json(
    {
      monthlySalary: settingsRow?.monthlySalary ?? "0.00",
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
      isExpensePartition: data.isExpensePartition,
      color: data.color ?? null,
      sortOrder,
      active: true,
    })
    .returning({
      id: salaryPartitions.id,
      name: salaryPartitions.name,
      amount: salaryPartitions.amount,
      isExpensePartition: salaryPartitions.isExpensePartition,
      color: salaryPartitions.color,
      sortOrder: salaryPartitions.sortOrder,
      active: salaryPartitions.active,
    });

  return NextResponse.json(created, { status: 201 });
}
