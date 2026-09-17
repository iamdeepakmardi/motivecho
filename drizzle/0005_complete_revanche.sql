CREATE TABLE "billing_transactions" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"dodo_payment_id" text,
	"dodo_subscription_id" text,
	"dodo_customer_id" text,
	"amount" integer NOT NULL,
	"currency" varchar(8) DEFAULT 'USD' NOT NULL,
	"status" varchar(32) DEFAULT 'succeeded' NOT NULL,
	"invoice_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "global_domain_pages" (
	"id" text PRIMARY KEY NOT NULL,
	"domain" text NOT NULL,
	"url" text NOT NULL,
	"path" text DEFAULT '/' NOT NULL,
	"page_type" varchar(64) DEFAULT 'homepage' NOT NULL,
	"discovered_via" varchar(32) DEFAULT 'sitemap' NOT NULL,
	"last_crawled_at" timestamp with time zone,
	"last_snapshot_hash" text,
	"last_screenshot_url" text,
	"status" varchar(32) DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "platform_settings" (
	"key" varchar(64) PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DROP INDEX "monitoring_jobs_comp_idx";--> statement-breakpoint
ALTER TABLE "organizations" ALTER COLUMN "tier" SET DEFAULT 'free';--> statement-breakpoint
ALTER TABLE "changes" ADD COLUMN "motive_decoded" text;--> statement-breakpoint
ALTER TABLE "changes" ADD COLUMN "threat_score" integer DEFAULT 50 NOT NULL;--> statement-breakpoint
ALTER TABLE "changes" ADD COLUMN "sales_counter_script" text;--> statement-breakpoint
ALTER TABLE "changes" ADD COLUMN "counter_move" text;--> statement-breakpoint
ALTER TABLE "competitors" ADD COLUMN "domain_type" varchar(32) DEFAULT 'competitor' NOT NULL;--> statement-breakpoint
ALTER TABLE "global_domains" ADD COLUMN "next_scan_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "global_domains" ADD COLUMN "monitoring_frequency" varchar(32) DEFAULT 'daily' NOT NULL;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "status" varchar(32) DEFAULT 'active' NOT NULL;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "max_competitors_limit" integer;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "dodo_customer_id" text;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "dodo_subscription_id" text;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "subscription_status" varchar(32) DEFAULT 'free' NOT NULL;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "current_period_end" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "cancel_at_period_end" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "billing_transactions" ADD CONSTRAINT "billing_transactions_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "billing_txn_org_idx" ON "billing_transactions" USING btree ("org_id");--> statement-breakpoint
CREATE INDEX "billing_txn_sub_idx" ON "billing_transactions" USING btree ("dodo_subscription_id");--> statement-breakpoint
CREATE INDEX "global_domain_pages_domain_idx" ON "global_domain_pages" USING btree ("domain");--> statement-breakpoint
CREATE INDEX "global_domain_pages_url_idx" ON "global_domain_pages" USING btree ("url");--> statement-breakpoint
CREATE INDEX "global_domain_pages_status_idx" ON "global_domain_pages" USING btree ("status");--> statement-breakpoint
CREATE INDEX "alerts_change_idx" ON "alerts" USING btree ("change_id");--> statement-breakpoint
CREATE INDEX "audit_logs_user_idx" ON "audit_logs" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "changes_threat_score_idx" ON "changes" USING btree ("threat_score");--> statement-breakpoint
CREATE INDEX "changes_comp_page_idx" ON "changes" USING btree ("competitor_page_id");--> statement-breakpoint
CREATE INDEX "changes_snapshot_idx" ON "changes" USING btree ("snapshot_id");--> statement-breakpoint
CREATE INDEX "changes_comp_detected_desc_idx" ON "changes" USING btree ("competitor_id","detected_at");--> statement-breakpoint
CREATE INDEX "comp_page_comp_status_idx" ON "competitor_pages" USING btree ("competitor_id","status");--> statement-breakpoint
CREATE INDEX "competitor_domain_type_idx" ON "competitors" USING btree ("domain_type");--> statement-breakpoint
CREATE INDEX "global_timeline_domain_detected_idx" ON "global_change_timeline" USING btree ("domain","detected_at");--> statement-breakpoint
CREATE INDEX "global_domains_status_next_scan_idx" ON "global_domains" USING btree ("status","next_scan_at");--> statement-breakpoint
CREATE INDEX "global_domains_total_changes_idx" ON "global_domains" USING btree ("total_changes_count");--> statement-breakpoint
CREATE UNIQUE INDEX "monitoring_jobs_comp_uidx" ON "monitoring_jobs" USING btree ("competitor_id");--> statement-breakpoint
CREATE INDEX "orgs_dodo_customer_idx" ON "organizations" USING btree ("dodo_customer_id");--> statement-breakpoint
CREATE INDEX "orgs_status_tier_idx" ON "organizations" USING btree ("status","tier");--> statement-breakpoint
CREATE INDEX "snapshots_crawl_run_idx" ON "snapshots" USING btree ("crawl_run_id");--> statement-breakpoint
CREATE INDEX "users_email_verif_token_idx" ON "users" USING btree ("email_verification_token");