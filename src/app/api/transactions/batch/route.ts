import { inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { categories, paymentMethods, transactions } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { computeLedgerMonth } from "@/lib/cards";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  type BatchTransactionItemInput,
  batchCreateTransactionsSchema,
  batchTransactionItemSchema,
} from "@/lib/validations/transaction";
import type {
  BatchCreatedItem,
  BatchTransactionError,
  BatchTransactionsResponse,
  TransactionItem,
} from "@/types/transactions";

const BATCH_RATE_LIMIT = 20;
const BATCH_WINDOW_MS = 60 * 1000;

function serializeTransaction(
  row: typeof transactions.$inferSelect,
): TransactionItem {
  return {
    id: row.id,
    date: row.date,
    ledgerMonth: row.ledgerMonth,
    description: row.description,
    amount: row.amount,
    flow: row.flow,
    isFixed: row.isFixed,
    categoryId: row.categoryId,
    paymentMethodId: row.paymentMethodId,
    recurringTemplateId: row.recurringTemplateId,
    note: row.note,
    source: row.source,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function getFallbackClientId(raw: unknown, index: number): string {
  if (
    typeof raw === "object" &&
    raw !== null &&
    "clientId" in raw &&
    typeof (raw as Record<string, unknown>).clientId === "string"
  ) {
    return (raw as Record<string, unknown>).clientId as string;
  }
  return `row-${index}`;
}

export async function POST(request: Request) {
  let session: Awaited<ReturnType<typeof getSession>> = null;
  try {
    session = await getSession();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rateLimit = checkRateLimit(
    `batch:user:${session.userId}`,
    BATCH_RATE_LIMIT,
    BATCH_WINDOW_MS,
  );
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many sync requests. Wait and try again." },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
      },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const envelope = batchCreateTransactionsSchema.safeParse(body);
  if (!envelope.success) {
    const message =
      envelope.error.issues[0]?.message ||
      "Request must include between 1 and 100 items.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const errors: BatchTransactionError[] = [];
  const parsedItems: BatchTransactionItemInput[] = [];
  const seenClientIds = new Set<string>();

  for (let i = 0; i < envelope.data.items.length; i += 1) {
    const rawItem = envelope.data.items[i];
    const parsed = batchTransactionItemSchema.safeParse(rawItem);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      errors.push({
        clientId: getFallbackClientId(rawItem, i),
        code: "VALIDATION_ERROR",
        message: issue?.message || "Invalid transaction values.",
        field: issue?.path[0] !== undefined ? String(issue.path[0]) : undefined,
      });
      continue;
    }

    if (seenClientIds.has(parsed.data.clientId)) {
      errors.push({
        clientId: parsed.data.clientId,
        code: "DUPLICATE_IN_BATCH",
        message: "Duplicate clientId in batch request.",
        field: "clientId",
      });
      continue;
    }

    seenClientIds.add(parsed.data.clientId);
    parsedItems.push(parsed.data);
  }

  if (parsedItems.length === 0) {
    const response: BatchTransactionsResponse = { created: [], errors };
    return NextResponse.json(response, { status: 200 });
  }

  const categoryIds = Array.from(
    new Set(
      parsedItems
        .map((item) => item.categoryId)
        .filter((id): id is number => typeof id === "number"),
    ),
  );
  const methodIds = Array.from(
    new Set(
      parsedItems
        .map((item) => item.paymentMethodId)
        .filter((id): id is number => typeof id === "number"),
    ),
  );

  const validCategoryIds = new Set<number>();
  const activeMethodMap = new Map<
    number,
    { kind: string; statementDay: number | null; paymentMonthOffset: number }
  >();

  try {
    if (categoryIds.length > 0) {
      const foundCategories = await db
        .select({ id: categories.id })
        .from(categories)
        .where(inArray(categories.id, categoryIds));
      for (const row of foundCategories) {
        validCategoryIds.add(row.id);
      }
    }

    if (methodIds.length > 0) {
      const foundMethods = await db
        .select({
          id: paymentMethods.id,
          active: paymentMethods.active,
          kind: paymentMethods.kind,
          statementDay: paymentMethods.statementDay,
          paymentMonthOffset: paymentMethods.paymentMonthOffset,
        })
        .from(paymentMethods)
        .where(inArray(paymentMethods.id, methodIds));
      for (const row of foundMethods) {
        if (row.active) {
          activeMethodMap.set(row.id, {
            kind: row.kind,
            statementDay: row.statementDay,
            paymentMonthOffset: row.paymentMonthOffset,
          });
        }
      }
    }
  } catch {
    return NextResponse.json(
      { error: "Failed to validate referenced categories or payment methods." },
      { status: 500 },
    );
  }

  const validItems: BatchTransactionItemInput[] = [];
  for (const item of parsedItems) {
    if (
      typeof item.categoryId === "number" &&
      !validCategoryIds.has(item.categoryId)
    ) {
      errors.push({
        clientId: item.clientId,
        code: "INVALID_CATEGORY",
        message: "Category not found.",
        field: "categoryId",
      });
      continue;
    }

    if (
      typeof item.paymentMethodId === "number" &&
      !activeMethodMap.has(item.paymentMethodId)
    ) {
      errors.push({
        clientId: item.clientId,
        code: "INVALID_PAYMENT_METHOD",
        message: "Payment method not found or inactive.",
        field: "paymentMethodId",
      });
      continue;
    }

    validItems.push(item);
  }

  if (validItems.length === 0) {
    const response: BatchTransactionsResponse = { created: [], errors };
    return NextResponse.json(response, { status: 200 });
  }

  try {
    const insertedRows = await db
      .insert(transactions)
      .values(
        validItems.map((item) => {
          const methodMeta =
            typeof item.paymentMethodId === "number"
              ? (activeMethodMap.get(item.paymentMethodId) ?? null)
              : null;
          return {
            clientId: item.clientId,
            date: item.date,
            ledgerMonth:
              item.ledgerMonth ?? computeLedgerMonth(item.date, methodMeta),
            description: item.description,
            amount: item.amount,
            flow: item.flow,
            isFixed: item.flow === "expense" ? item.isFixed : false,
            categoryId: item.categoryId ?? null,
            paymentMethodId: item.paymentMethodId ?? null,
            recurringTemplateId: null,
            note: item.note ?? null,
            source: "web" as const,
          };
        }),
      )
      .onConflictDoNothing({ target: transactions.clientId })
      .returning();

    const createdMap = new Map<string, BatchCreatedItem>();
    for (const row of insertedRows) {
      if (row.clientId) {
        createdMap.set(row.clientId, {
          clientId: row.clientId,
          transaction: serializeTransaction(row),
          deduplicated: false,
        });
      }
    }

    const missingClientIds = validItems
      .map((item) => item.clientId)
      .filter((clientId) => !createdMap.has(clientId));

    if (missingClientIds.length > 0) {
      const existingRows = await db
        .select()
        .from(transactions)
        .where(inArray(transactions.clientId, missingClientIds));

      for (const row of existingRows) {
        if (row.clientId) {
          createdMap.set(row.clientId, {
            clientId: row.clientId,
            transaction: serializeTransaction(row),
            deduplicated: true,
          });
        }
      }
    }

    const created: BatchCreatedItem[] = [];
    for (const item of validItems) {
      const matched = createdMap.get(item.clientId);
      if (matched) {
        created.push(matched);
      } else {
        errors.push({
          clientId: item.clientId,
          code: "DB_ERROR",
          message: "Transaction could not be confirmed after insert.",
        });
      }
    }

    const response: BatchTransactionsResponse = { created, errors };
    return NextResponse.json(response, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Failed to save batch transactions." },
      { status: 500 },
    );
  }
}
