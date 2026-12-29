import { and, eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  apiTokens,
  categories,
  paymentMethods,
  transactions,
} from "@/db/schema";
import { computeLedgerMonth } from "@/lib/cards";
import { getTodayIST } from "@/lib/dates";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  extractBearerToken,
  hashApiToken,
  verifyTokenHash,
} from "@/lib/tokens";
import { quickTransactionSchema } from "@/lib/validations/token";

const IP_LIMIT = 30;
const TOKEN_LIMIT = 60;
const WINDOW_MS = 60 * 1000;

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const ipLimit = checkRateLimit(`quick:ip:${ip}`, IP_LIMIT, WINDOW_MS);
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please wait and try again." },
      {
        status: 429,
        headers: { "Retry-After": String(ipLimit.retryAfterSeconds) },
      },
    );
  }

  const rawToken = extractBearerToken(request.headers.get("authorization"));
  if (!rawToken) {
    return NextResponse.json(
      { error: "Missing or invalid Authorization header" },
      { status: 401 },
    );
  }

  const tokenHash = hashApiToken(rawToken);

  let matchedToken: { id: number; tokenHash: string } | undefined;
  try {
    const [row] = await db
      .select({
        id: apiTokens.id,
        tokenHash: apiTokens.tokenHash,
      })
      .from(apiTokens)
      .where(eq(apiTokens.tokenHash, tokenHash))
      .limit(1);

    matchedToken = row;
  } catch {
    return NextResponse.json(
      { error: "Authentication check failed" },
      { status: 500 },
    );
  }

  if (!matchedToken || !verifyTokenHash(tokenHash, matchedToken.tokenHash)) {
    return NextResponse.json(
      { error: "Invalid or revoked API token" },
      { status: 401 },
    );
  }

  const tokenLimit = checkRateLimit(
    `quick:token:${matchedToken.id}`,
    TOKEN_LIMIT,
    WINDOW_MS,
  );
  if (!tokenLimit.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded for this token." },
      {
        status: 429,
        headers: { "Retry-After": String(tokenLimit.retryAfterSeconds) },
      },
    );
  }

  try {
    await db
      .update(apiTokens)
      .set({ lastUsedAt: new Date() })
      .where(eq(apiTokens.id, matchedToken.id));
  } catch {
    // Non-fatal metadata update failure
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = quickTransactionSchema.safeParse(body);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message || "Validation failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const data = parsed.data;

  let categoryId: number | null = null;
  let matchedCategoryName: string | null = null;
  let categoryDefaultIsFixed = false;

  if (data.category) {
    const normalizedCategory = data.category.toLowerCase();
    const [categoryRow] = await db
      .select({
        id: categories.id,
        name: categories.name,
        defaultType: categories.defaultType,
      })
      .from(categories)
      .where(sql`lower(${categories.name}) = ${normalizedCategory}`)
      .limit(1);

    if (!categoryRow) {
      return NextResponse.json(
        { error: `Category "${data.category}" not found.` },
        { status: 400 },
      );
    }

    categoryId = categoryRow.id;
    matchedCategoryName = categoryRow.name;
    categoryDefaultIsFixed = categoryRow.defaultType === "fixed";
  }

  let paymentMethodId: number | null = null;
  let methodMeta: {
    kind: string;
    statementDay: number | null;
    paymentMonthOffset: number;
  } | null = null;
  if (data.paymentMethod) {
    const normalizedMethod = data.paymentMethod.toLowerCase();
    const [methodRow] = await db
      .select({
        id: paymentMethods.id,
        kind: paymentMethods.kind,
        statementDay: paymentMethods.statementDay,
        paymentMonthOffset: paymentMethods.paymentMonthOffset,
      })
      .from(paymentMethods)
      .where(
        and(
          sql`lower(${paymentMethods.name}) = ${normalizedMethod}`,
          eq(paymentMethods.active, true),
        ),
      )
      .limit(1);

    if (!methodRow) {
      return NextResponse.json(
        { error: `Active payment method "${data.paymentMethod}" not found.` },
        { status: 400 },
      );
    }

    paymentMethodId = methodRow.id;
    methodMeta = methodRow;
  }

  const description =
    data.description || data.note || matchedCategoryName || "Quick expense";
  const dateToUse = data.date ?? getTodayIST();
  const ledgerMonth = computeLedgerMonth(dateToUse, methodMeta);
  const isFixed = data.isFixed ?? categoryDefaultIsFixed;

  try {
    const [created] = await db
      .insert(transactions)
      .values({
        date: dateToUse,
        ledgerMonth,
        description,
        amount: data.amount,
        flow: "expense",
        isFixed,
        categoryId,
        paymentMethodId,
        note: data.note ?? null,
        source: "shortcut",
      })
      .returning({
        id: transactions.id,
        date: transactions.date,
        ledgerMonth: transactions.ledgerMonth,
        description: transactions.description,
        amount: transactions.amount,
        flow: transactions.flow,
        isFixed: transactions.isFixed,
        categoryId: transactions.categoryId,
        paymentMethodId: transactions.paymentMethodId,
        note: transactions.note,
        source: transactions.source,
        createdAt: transactions.createdAt,
      });

    return NextResponse.json(created, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Failed to log expense" },
      { status: 500 },
    );
  }
}
