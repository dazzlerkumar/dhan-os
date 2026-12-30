CREATE TYPE "public"."liability_kind" AS ENUM('loan', 'other');--> statement-breakpoint
CREATE TYPE "public"."net_worth_flow_direction" AS ENUM('addition', 'withdrawal');--> statement-breakpoint
CREATE TYPE "public"."snapshot_source" AS ENUM('live_freeze', 'backfill', 'manual_edit');--> statement-breakpoint
CREATE TABLE "liabilities" (
	"id" serial PRIMARY KEY NOT NULL,
	"kind" "liability_kind" DEFAULT 'loan' NOT NULL,
	"institution" text NOT NULL,
	"label" text NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "liabilities_amount_non_negative" CHECK ("liabilities"."amount" >= 0)
);
--> statement-breakpoint
CREATE TABLE "net_worth_flows" (
	"id" serial PRIMARY KEY NOT NULL,
	"date" date NOT NULL,
	"direction" "net_worth_flow_direction" DEFAULT 'withdrawal' NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"purpose" text NOT NULL,
	"holding_id" integer,
	"source_label" text NOT NULL,
	"asset_class" "asset_class",
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "nw_flows_amount_positive" CHECK ("net_worth_flows"."amount" > 0)
);
--> statement-breakpoint
CREATE TABLE "salary_history" (
	"id" serial PRIMARY KEY NOT NULL,
	"effective_from" date NOT NULL,
	"monthly_salary" numeric(14, 2) NOT NULL,
	"label" text,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "salary_history_effective_from_unique" UNIQUE("effective_from"),
	CONSTRAINT "salary_history_effective_first_day" CHECK (EXTRACT(DAY FROM "salary_history"."effective_from") = 1),
	CONSTRAINT "salary_history_amount_positive" CHECK ("salary_history"."monthly_salary" > 0)
);
--> statement-breakpoint
ALTER TABLE "holdings" ADD COLUMN "monthly_sip" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "net_worth_snapshots" ADD COLUMN "liabilities_total" numeric(14, 2) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "net_worth_snapshots" ADD COLUMN "net_worth" numeric(14, 2) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "net_worth_snapshots" ADD COLUMN "remarks" text;--> statement-breakpoint
ALTER TABLE "net_worth_snapshots" ADD COLUMN "source" "snapshot_source" DEFAULT 'live_freeze' NOT NULL;--> statement-breakpoint
ALTER TABLE "net_worth_snapshots" ADD COLUMN "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "net_worth_snapshots" ADD COLUMN "updated_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "net_worth_flows" ADD CONSTRAINT "net_worth_flows_holding_id_holdings_id_fk" FOREIGN KEY ("holding_id") REFERENCES "public"."holdings"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "nw_flows_date_idx" ON "net_worth_flows" USING btree ("date");--> statement-breakpoint
ALTER TABLE "holdings" ADD CONSTRAINT "holdings_amount_non_negative" CHECK ("holdings"."amount" >= 0);--> statement-breakpoint
ALTER TABLE "holdings" ADD CONSTRAINT "holdings_monthly_sip_non_negative" CHECK ("holdings"."monthly_sip" IS NULL OR "holdings"."monthly_sip" >= 0);--> statement-breakpoint
ALTER TABLE "net_worth_snapshots" ADD CONSTRAINT "nw_snapshots_month_first_day" CHECK (EXTRACT(DAY FROM "net_worth_snapshots"."month") = 1);--> statement-breakpoint
ALTER TABLE "net_worth_snapshots" ADD CONSTRAINT "nw_snapshots_total_matches_sum" CHECK ("net_worth_snapshots"."total" = "net_worth_snapshots"."savings_total" + "net_worth_snapshots"."fd_rd_total" + "net_worth_snapshots"."mf_total" + "net_worth_snapshots"."stocks_total");--> statement-breakpoint
ALTER TABLE "net_worth_snapshots" ADD CONSTRAINT "nw_snapshots_liabilities_non_negative" CHECK ("net_worth_snapshots"."liabilities_total" >= 0);--> statement-breakpoint
UPDATE "net_worth_snapshots" SET "net_worth" = "total" - "liabilities_total";--> statement-breakpoint
ALTER TABLE "net_worth_snapshots" ADD CONSTRAINT "nw_snapshots_net_worth_matches_diff" CHECK ("net_worth_snapshots"."net_worth" = "net_worth_snapshots"."total" - "net_worth_snapshots"."liabilities_total");