import { z } from "zod";
import { isValidCalendarDate } from "@/lib/dates";

const dateRegex = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export const MAX_TRANSACTIONS_LIMIT = 1000;
export const MAX_BATCH_SIZE = 100;
const MAX_TRANSACTION_AMOUNT = 9_999_999_999.99;

export const clientIdSchema = z
  .string()
  .trim()
  .regex(/^[a-zA-Z0-9_-]{1,64}$/, "Invalid client ID");

export const ledgerMonthSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "ledgerMonth must be in YYYY-MM format");

export const createTransactionSchema = z.object({
  date: z
    .string()
    .regex(dateRegex, "Date must be a valid date in YYYY-MM-DD format"),
  ledgerMonth: ledgerMonthSchema.optional(),
  description: z
    .string()
    .trim()
    .min(1, "Description is required")
    .max(300, "Description must be at most 300 characters"),
  amount: z
    .union([z.number(), z.string()])
    .refine(
      (val) => {
        if (typeof val === "string" && val.trim().length === 0) {
          return false;
        }
        const n = Number(val);
        return Number.isFinite(n) && n > 0 && n <= MAX_TRANSACTION_AMOUNT;
      },
      { message: "amount must be greater than 0 and at most 9999999999.99" },
    )
    .transform((val) => Number(val).toFixed(2)),
  flow: z.enum(["income", "expense", "invest"]).default("expense"),
  isFixed: z.boolean().default(false),
  categoryId: z.number().int().positive().nullable().optional(),
  paymentMethodId: z.number().int().positive().nullable().optional(),
  recurringTemplateId: z.number().int().positive().nullable().optional(),
  note: z
    .string()
    .trim()
    .max(1000, "Note must be at most 1000 characters")
    .nullable()
    .optional(),
  source: z.enum(["web", "shortcut"]).default("web"),
});

export const batchTransactionItemSchema = z
  .object({
    clientId: clientIdSchema,
    date: z
      .string()
      .refine(
        isValidCalendarDate,
        "Date must be a valid calendar date in YYYY-MM-DD format",
      ),
    ledgerMonth: ledgerMonthSchema.optional(),
    description: z
      .string()
      .trim()
      .min(1, "Description is required")
      .max(300, "Description must be at most 300 characters"),
    amount: z
      .union([z.number(), z.string()])
      .refine(
        (val) => {
          if (typeof val === "string" && val.trim().length === 0) {
            return false;
          }
          const n = Number(val);
          return Number.isFinite(n) && n > 0 && n <= MAX_TRANSACTION_AMOUNT;
        },
        { message: "amount must be greater than 0 and at most 9999999999.99" },
      )
      .transform((val) => Number(val).toFixed(2)),
    flow: z.enum(["income", "expense", "invest"]).default("expense"),
    isFixed: z.boolean().default(false),
    categoryId: z.number().int().positive().nullable().optional(),
    paymentMethodId: z.number().int().positive().nullable().optional(),
    note: z
      .string()
      .trim()
      .max(1000, "Note must be at most 1000 characters")
      .nullable()
      .optional(),
  })
  .strict();

export const batchCreateTransactionsSchema = z.object({
  items: z.array(z.unknown()).min(1).max(MAX_BATCH_SIZE),
});

export const updateTransactionSchema = z.object({
  date: z
    .string()
    .regex(dateRegex, "Date must be a valid date in YYYY-MM-DD format")
    .optional(),
  ledgerMonth: ledgerMonthSchema.optional(),
  description: z
    .string()
    .trim()
    .min(1, "Description cannot be empty")
    .max(300, "Description must be at most 300 characters")
    .optional(),
  amount: z
    .union([z.number(), z.string()])
    .refine(
      (val) => {
        if (typeof val === "string" && val.trim().length === 0) {
          return false;
        }
        const n = Number(val);
        return Number.isFinite(n) && n > 0 && n <= MAX_TRANSACTION_AMOUNT;
      },
      { message: "amount must be greater than 0 and at most 9999999999.99" },
    )
    .transform((val) => Number(val).toFixed(2))
    .optional(),
  flow: z.enum(["income", "expense", "invest"]).optional(),
  isFixed: z.boolean().optional(),
  categoryId: z.number().int().positive().nullable().optional(),
  paymentMethodId: z.number().int().positive().nullable().optional(),
  note: z
    .string()
    .trim()
    .max(1000, "Note must be at most 1000 characters")
    .nullable()
    .optional(),
  recurringTemplateId: z.unknown().optional(),
  source: z.unknown().optional(),
});

export const logRecurringTemplateSchema = z.object({
  date: z
    .string()
    .regex(dateRegex, "Date must be a valid date in YYYY-MM-DD format")
    .optional(),
  amount: z
    .union([z.number(), z.string()])
    .refine(
      (val) => {
        if (typeof val === "string" && val.trim().length === 0) {
          return false;
        }
        const n = Number(val);
        return Number.isFinite(n) && n > 0 && n <= MAX_TRANSACTION_AMOUNT;
      },
      { message: "amount must be greater than 0 and at most 9999999999.99" },
    )
    .transform((val) => Number(val).toFixed(2))
    .optional(),
});

export function parseMonthRange(
  month: string,
): { startDate: string; endDate: string } | null {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return null;
  }
  const [yearStr, monthStr] = month.split("-");
  const year = Number.parseInt(yearStr, 10);
  const monthNum = Number.parseInt(monthStr, 10);
  const startDate = `${yearStr}-${monthStr}-01`;
  const nextYear = monthNum === 12 ? year + 1 : year;
  const nextMonth = monthNum === 12 ? 1 : monthNum + 1;
  const endDate = `${nextYear}-${String(nextMonth).padStart(2, "0")}-01`;
  return { startDate, endDate };
}

export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;
export type BatchTransactionItemInput = z.infer<
  typeof batchTransactionItemSchema
>;
export type UpdateTransactionInput = z.infer<typeof updateTransactionSchema>;
export type LogRecurringTemplateInput = z.infer<
  typeof logRecurringTemplateSchema
>;
