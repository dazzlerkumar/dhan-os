import { NextResponse } from "next/server";
import { and, asc, eq, isNotNull } from "drizzle-orm";
import { db } from "@/db";
import {
  categories,
  paymentMethods,
  recurringTemplates,
  transactions,
} from "@/db/schema";
import { getSession } from "@/lib/auth";
import { parseMonthRange } from "@/lib/validations/transaction";

export async function GET(request: Request) {
  let session: unknown;
  try {
    session = await getSession();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const month = searchParams.get("month");

  if (month !== null && !parseMonthRange(month)) {
    return NextResponse.json(
      { error: "Invalid month format. Expected YYYY-MM" },
      { status: 400 },
    );
  }

  const [templates, loggedRows] = await Promise.all([
    db
      .select({
        id: recurringTemplates.id,
        description: recurringTemplates.description,
        amount: recurringTemplates.amount,
        categoryId: recurringTemplates.categoryId,
        categoryName: categories.name,
        categoryColor: categories.color,
        paymentMethodId: recurringTemplates.paymentMethodId,
        paymentMethodName: paymentMethods.name,
        isFixed: recurringTemplates.isFixed,
        dayOfMonth: recurringTemplates.dayOfMonth,
        active: recurringTemplates.active,
      })
      .from(recurringTemplates)
      .leftJoin(categories, eq(recurringTemplates.categoryId, categories.id))
      .leftJoin(
        paymentMethods,
        eq(recurringTemplates.paymentMethodId, paymentMethods.id),
      )
      .where(eq(recurringTemplates.active, true))
      .orderBy(asc(recurringTemplates.dayOfMonth), asc(recurringTemplates.id)),
    month
      ? db
          .selectDistinct({
            templateId: transactions.recurringTemplateId,
          })
          .from(transactions)
          .where(
            and(
              eq(transactions.ledgerMonth, month),
              isNotNull(transactions.recurringTemplateId),
            ),
          )
      : Promise.resolve(null),
  ]);

  if (loggedRows === null) {
    return NextResponse.json(templates, { status: 200 });
  }

  const loggedSet = new Set<number>();
  for (const row of loggedRows) {
    if (row.templateId !== null) loggedSet.add(row.templateId);
  }

  const enriched = templates.map((template) => ({
    ...template,
    loggedInMonth: loggedSet.has(template.id),
  }));

  return NextResponse.json(enriched, { status: 200 });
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

  let body: {
    description?: string;
    amount?: number | string | null;
    categoryId?: number | null;
    paymentMethodId?: number | null;
    isFixed?: boolean;
    dayOfMonth?: number | null;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body.description || !body.description.trim()) {
    return NextResponse.json(
      { error: "Description is required" },
      { status: 400 },
    );
  }

  try {
    const [template] = await db
      .insert(recurringTemplates)
      .values({
        description: body.description.trim(),
        amount: body.amount ? String(body.amount) : null,
        categoryId: body.categoryId ?? null,
        paymentMethodId: body.paymentMethodId ?? null,
        isFixed: body.isFixed ?? true,
        dayOfMonth: body.dayOfMonth ?? null,
        active: true,
      })
      .returning();

    return NextResponse.json(template, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Failed to create recurring template" },
      { status: 500 },
    );
  }
}
