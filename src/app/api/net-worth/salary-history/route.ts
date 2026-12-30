import { asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { salaryHistory } from "@/db/schema";
import { getSession } from "@/lib/auth";
import {
  computeShortMonthLabel,
  enrichSalaryHistory,
  isPgUniqueViolation,
} from "@/lib/net-worth";
import { syncSalarySettingsFromHistory } from "@/lib/salary-sync";
import { createSalaryHistorySchema } from "@/lib/validations/net-worth";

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
    .from(salaryHistory)
    .orderBy(asc(salaryHistory.effectiveFrom));

  return NextResponse.json(enrichSalaryHistory(rows), { status: 200 });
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

  const parsed = createSalaryHistorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Validation failed" },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const [existing] = await db
    .select({ id: salaryHistory.id })
    .from(salaryHistory)
    .where(eq(salaryHistory.effectiveFrom, data.effectiveFrom))
    .limit(1);

  if (existing) {
    return NextResponse.json(
      {
        error: `A salary entry for ${computeShortMonthLabel(data.effectiveFrom)} already exists. Edit it instead.`,
      },
      { status: 409 },
    );
  }

  try {
    const [created] = await db
      .insert(salaryHistory)
      .values({
        effectiveFrom: data.effectiveFrom,
        monthlySalary: data.monthlySalary,
        label: data.label?.trim() || null,
        note: data.note?.trim() || null,
      })
      .returning();

    await syncSalarySettingsFromHistory();

    return NextResponse.json(
      {
        ...created,
        createdAt: created.createdAt.toISOString(),
        updatedAt: created.updatedAt.toISOString(),
      },
      { status: 201 },
    );
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      return NextResponse.json(
        {
          error: `A salary entry for ${computeShortMonthLabel(data.effectiveFrom)} already exists.`,
        },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { error: "Failed to save salary entry" },
      { status: 500 },
    );
  }
}
