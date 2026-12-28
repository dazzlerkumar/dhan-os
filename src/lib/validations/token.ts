import { z } from "zod";
import { isValidCalendarDate } from "@/lib/dates";

export const createTokenSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, "Label is required")
    .max(60, "Label must be at most 60 characters"),
});

export const quickTransactionSchema = z.object({
  amount: z
    .union([z.number(), z.string()])
    .refine(
      (val) => {
        if (typeof val === "string" && !val.trim()) {
          return false;
        }
        const n = Number(val);
        return Number.isFinite(n) && n > 0 && n <= 9_999_999_999.99;
      },
      { message: "amount must be a finite number greater than 0" },
    )
    .transform((val) => Number(val).toFixed(2)),
  category: z.string().trim().max(100).optional().nullable(),
  paymentMethod: z.string().trim().max(100).optional().nullable(),
  description: z.string().trim().max(200).optional().nullable(),
  note: z.string().trim().max(500).optional().nullable(),
  date: z
    .string()
    .trim()
    .refine(isValidCalendarDate, {
      message: "date must be a valid calendar date in YYYY-MM-DD format",
    })
    .optional(),
  isFixed: z.boolean().optional(),
});

export type CreateTokenInput = z.infer<typeof createTokenSchema>;
export type QuickTransactionInput = z.infer<typeof quickTransactionSchema>;
