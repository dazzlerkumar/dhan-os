ALTER TABLE "transactions" ADD COLUMN "client_id" text;--> statement-breakpoint
CREATE UNIQUE INDEX "tx_client_id_unique" ON "transactions" USING btree ("client_id");