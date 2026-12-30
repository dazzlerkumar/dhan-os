import { z } from "zod";

const nonNegativeMoney = z
  .union([z.number(), z.string()])
  .refine(
    (val) => {
      if (typeof val === "string" && val.trim().length === 0) {
        return false;
      }
      const n = Number(val);
      return Number.isFinite(n) && n >= 0 && n <= 999_999_999_999.99;
    },
    { message: "Amount must be 0 or greater" },
  )
  .transform((val) => Number(val).toFixed(2));

export const salaryPartitionKindSchema = z.enum([
  "expense",
  "emi",
  "invest",
  "savings",
]);

export const updateSalarySettingsSchema = z.object({
  monthlySalary: nonNegativeMoney,
});

export const createSalaryPartitionSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  amount: nonNegativeMoney,
  kind: salaryPartitionKindSchema.optional(),
  isExpensePartition: z.boolean().default(false),
  color: z.string().trim().nullable().optional(),
  sortOrder: z.number().int().min(0).optional(),
});

export const updateSalaryPartitionSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80).optional(),
  amount: nonNegativeMoney.optional(),
  kind: salaryPartitionKindSchema.optional(),
  isExpensePartition: z.boolean().optional(),
  color: z.string().trim().nullable().optional(),
  sortOrder: z.number().int().min(0).optional(),
  active: z.boolean().optional(),
});
