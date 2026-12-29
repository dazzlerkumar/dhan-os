CREATE TABLE "salary_partitions" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"is_expense_partition" boolean DEFAULT false NOT NULL,
	"color" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "salary_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"singleton" boolean DEFAULT true NOT NULL,
	"monthly_salary" numeric(14, 2) DEFAULT '0' NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "salary_settings_singleton_unique" UNIQUE("singleton"),
	CONSTRAINT "salary_settings_singleton_true" CHECK ("salary_settings"."singleton" = true)
);
--> statement-breakpoint
ALTER TABLE "credit_card_statements" ADD COLUMN "ledger_month" text;--> statement-breakpoint
UPDATE "credit_card_statements" SET "ledger_month" = COALESCE(to_char("paid_date", 'YYYY-MM'), to_char("cycle_month", 'YYYY-MM')) WHERE "ledger_month" IS NULL;--> statement-breakpoint
ALTER TABLE "credit_card_statements" ALTER COLUMN "ledger_month" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "payment_methods" ADD COLUMN "payment_month_offset" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "ledger_month" text;--> statement-breakpoint
UPDATE "transactions" SET "ledger_month" = to_char("date", 'YYYY-MM') WHERE "ledger_month" IS NULL;--> statement-breakpoint
ALTER TABLE "transactions" ALTER COLUMN "ledger_month" SET NOT NULL;--> statement-breakpoint
CREATE INDEX "cc_stmt_ledger_month_idx" ON "credit_card_statements" USING btree ("ledger_month");--> statement-breakpoint
CREATE INDEX "tx_ledger_month_idx" ON "transactions" USING btree ("ledger_month");