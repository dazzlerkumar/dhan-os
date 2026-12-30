CREATE TYPE "public"."salary_partition_kind" AS ENUM('expense', 'emi', 'invest', 'savings');--> statement-breakpoint
ALTER TABLE "salary_partitions" ADD COLUMN "kind" "salary_partition_kind" DEFAULT 'expense' NOT NULL;--> statement-breakpoint
UPDATE "salary_partitions" SET "kind" = 'emi' WHERE "is_expense_partition" = false AND (lower("name") LIKE '%loan%' OR lower("name") LIKE '%emi%');--> statement-breakpoint
UPDATE "salary_partitions" SET "kind" = 'invest' WHERE "is_expense_partition" = false AND (lower("name") LIKE '%sip%' OR lower("name") LIKE '%invest%' OR lower("name") LIKE '%mutual%');--> statement-breakpoint
UPDATE "salary_partitions" SET "kind" = 'savings' WHERE "is_expense_partition" = false AND (lower("name") LIKE '%saving%');