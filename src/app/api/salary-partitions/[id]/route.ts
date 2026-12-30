import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { salaryPartitions } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { updateSalaryPartitionSchema } from "@/lib/validations/salary-partitions";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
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
  const partitionId = Number.parseInt(id, 10);
  if (Number.isNaN(partitionId) || partitionId <= 0) {
    return NextResponse.json(
      { error: "Invalid partition ID" },
      { status: 400 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = updateSalaryPartitionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Validation failed" },
      { status: 400 },
    );
  }

  const [existing] = await db
    .select({ id: salaryPartitions.id })
    .from(salaryPartitions)
    .where(eq(salaryPartitions.id, partitionId))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Partition not found" }, { status: 404 });
  }

  if (parsed.data.isExpensePartition === true) {
    await db
      .update(salaryPartitions)
      .set({ isExpensePartition: false, updatedAt: new Date() })
      .where(eq(salaryPartitions.isExpensePartition, true));
  }

  const updateSet = {
    ...parsed.data,
    ...(parsed.data.isExpensePartition === true
      ? { kind: "expense" as const }
      : {}),
    updatedAt: new Date(),
  };

  const [updated] = await db
    .update(salaryPartitions)
    .set(updateSet)
    .where(eq(salaryPartitions.id, partitionId))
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

  return NextResponse.json(updated, { status: 200 });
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
  const partitionId = Number.parseInt(id, 10);
  if (Number.isNaN(partitionId) || partitionId <= 0) {
    return NextResponse.json(
      { error: "Invalid partition ID" },
      { status: 400 },
    );
  }

  const [existing] = await db
    .select({ id: salaryPartitions.id })
    .from(salaryPartitions)
    .where(eq(salaryPartitions.id, partitionId))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Partition not found" }, { status: 404 });
  }

  await db.delete(salaryPartitions).where(eq(salaryPartitions.id, partitionId));

  return NextResponse.json({ message: "Partition deleted" }, { status: 200 });
}
