import { z } from "zod";
import { isValidCalendarDate } from "@/lib/dates";
import { normalizeMonthToFirstDay } from "@/lib/net-worth";

const MAX_MONEY = 999_999_999_999.99;
const STRICT_DECIMAL_RE = /^\d+(?:\.\d{1,2})?$/;

function toStrictDecimalString(val: number | string): string | null {
  if (typeof val === "number") {
    if (!Number.isFinite(val) || val < 0 || val > MAX_MONEY) return null;
    return val.toFixed(2);
  }
  const trimmed = val.trim();
  if (!STRICT_DECIMAL_RE.test(trimmed)) return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0 || num > MAX_MONEY) return null;
  const [whole, frac = ""] = trimmed.split(".");
  return `${BigInt(whole).toString()}.${frac.padEnd(2, "0")}`;
}

const nonNegativeMoney = z
  .union([z.number(), z.string()])
  .refine((val) => toStrictDecimalString(val) !== null, {
    message: "Enter a non-negative amount with up to 2 decimal places",
  })
  .transform((val) => toStrictDecimalString(val) as string);

const positiveMoney = z
  .union([z.number(), z.string()])
  .refine(
    (val) => {
      const formatted = toStrictDecimalString(val);
      return formatted !== null && formatted !== "0.00";
    },
    { message: "Amount must be at least 0.01 (up to 2 decimal places)" },
  )
  .transform((val) => toStrictDecimalString(val) as string);

const optionalNonNegativeMoney = z
  .union([z.number(), z.string(), z.null(), z.undefined()])
  .refine(
    (val) => {
      if (val === null || val === undefined) return true;
      if (typeof val === "string" && val.trim().length === 0) return true;
      return toStrictDecimalString(val) !== null;
    },
    { message: "Monthly SIP must be 0 or greater (up to 2 decimal places)" },
  )
  .transform((val) => {
    if (val === null || val === undefined) return null;
    if (typeof val === "string" && val.trim().length === 0) return null;
    return toStrictDecimalString(val) as string;
  });

const monthSchema = z
  .string()
  .trim()
  .refine((val) => normalizeMonthToFirstDay(val) !== null, {
    message: "Month must be YYYY-MM or YYYY-MM-01",
  })
  .transform((val) => normalizeMonthToFirstDay(val) as string);

const dateSchema = z
  .string()
  .trim()
  .refine((val) => isValidCalendarDate(val), {
    message: "Date must be a valid YYYY-MM-DD",
  });

const nonEmptyObject = (obj: Record<string, unknown>) =>
  Object.values(obj).some((v) => v !== undefined);

export const assetClassSchema = z.enum([
  "savings",
  "fd_rd",
  "mutual_fund",
  "stock",
]);

export const liabilityKindSchema = z.enum(["loan", "other"]);

export const createHoldingSchema = z.object({
  assetClass: assetClassSchema,
  institution: z.string().trim().min(1, "Institution is required").max(80),
  instrument: z
    .string()
    .trim()
    .min(1, "Account label / fund / ticker is required")
    .max(120),
  amount: nonNegativeMoney,
  monthlySip: optionalNonNegativeMoney.optional(),
});

export const updateHoldingSchema = z
  .object({
    assetClass: assetClassSchema.optional(),
    institution: z
      .string()
      .trim()
      .min(1, "Institution is required")
      .max(80)
      .optional(),
    instrument: z
      .string()
      .trim()
      .min(1, "Account label / fund / ticker is required")
      .max(120)
      .optional(),
    amount: nonNegativeMoney.optional(),
    monthlySip: optionalNonNegativeMoney.optional(),
  })
  .refine(nonEmptyObject, { message: "At least one field must be provided" });

export const createLiabilitySchema = z.object({
  kind: liabilityKindSchema.default("loan"),
  institution: z.string().trim().min(1, "Institution is required").max(80),
  label: z.string().trim().min(1, "Label is required").max(120),
  amount: nonNegativeMoney,
});

export const updateLiabilitySchema = z
  .object({
    kind: liabilityKindSchema.optional(),
    institution: z
      .string()
      .trim()
      .min(1, "Institution is required")
      .max(80)
      .optional(),
    label: z.string().trim().min(1, "Label is required").max(120).optional(),
    amount: nonNegativeMoney.optional(),
  })
  .refine(nonEmptyObject, { message: "At least one field must be provided" });

export const createSnapshotSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("freeze"),
    month: monthSchema,
    remarks: z.string().trim().max(400).nullable().optional(),
  }),
  z.object({
    mode: z.literal("backfill"),
    month: monthSchema,
    savingsTotal: nonNegativeMoney,
    fdRdTotal: nonNegativeMoney,
    mfTotal: nonNegativeMoney,
    stocksTotal: nonNegativeMoney,
    liabilitiesTotal: nonNegativeMoney.default("0.00"),
    remarks: z.string().trim().max(400).nullable().optional(),
  }),
]);

export const updateSnapshotSchema = z
  .object({
    savingsTotal: nonNegativeMoney.optional(),
    fdRdTotal: nonNegativeMoney.optional(),
    mfTotal: nonNegativeMoney.optional(),
    stocksTotal: nonNegativeMoney.optional(),
    liabilitiesTotal: nonNegativeMoney.optional(),
    remarks: z.string().trim().max(400).nullable().optional(),
  })
  .refine(nonEmptyObject, { message: "At least one field must be provided" });

export const flowDirectionSchema = z.enum(["addition", "withdrawal"]);

export const createFlowSchema = z.object({
  date: dateSchema,
  direction: flowDirectionSchema.default("withdrawal"),
  amount: positiveMoney,
  purpose: z.string().trim().min(1, "Purpose is required").max(160),
  holdingId: z.number().int().positive().nullable().optional(),
  sourceLabel: z.string().trim().max(220).optional(),
  assetClass: assetClassSchema.nullable().optional(),
  note: z.string().trim().max(400).nullable().optional(),
});

export const updateFlowSchema = z
  .object({
    date: dateSchema.optional(),
    direction: flowDirectionSchema.optional(),
    amount: positiveMoney.optional(),
    purpose: z
      .string()
      .trim()
      .min(1, "Purpose is required")
      .max(160)
      .optional(),
    holdingId: z.number().int().positive().nullable().optional(),
    sourceLabel: z.string().trim().min(1).max(220).optional(),
    assetClass: assetClassSchema.nullable().optional(),
    note: z.string().trim().max(400).nullable().optional(),
  })
  .refine(nonEmptyObject, { message: "At least one field must be provided" });

export const createSalaryHistorySchema = z.object({
  effectiveFrom: monthSchema,
  monthlySalary: positiveMoney,
  label: z.string().trim().max(100).nullable().optional(),
  note: z.string().trim().max(400).nullable().optional(),
});

export const updateSalaryHistorySchema = z
  .object({
    effectiveFrom: monthSchema.optional(),
    monthlySalary: positiveMoney.optional(),
    label: z.string().trim().max(100).nullable().optional(),
    note: z.string().trim().max(400).nullable().optional(),
  })
  .refine(nonEmptyObject, { message: "At least one field must be provided" });
