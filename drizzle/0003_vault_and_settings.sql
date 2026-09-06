ALTER TABLE "global_domains" ADD COLUMN IF NOT EXISTS "next_scan_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "global_domains" ADD COLUMN IF NOT EXISTS "monitoring_frequency" varchar(32) DEFAULT 'daily' NOT NULL;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "global_domains_status_next_scan_idx" ON "global_domains" USING btree ("status","next_scan_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "global_domains_total_changes_idx" ON "global_domains" USING btree ("total_changes_count");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "platform_settings" (
	"key" varchar(64) PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
