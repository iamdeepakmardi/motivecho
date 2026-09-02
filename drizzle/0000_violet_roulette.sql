CREATE TABLE "alerts" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text,
	"change_id" text,
	"competitor_id" text NOT NULL,
	"title" text NOT NULL,
	"impact" varchar(16) DEFAULT 'medium' NOT NULL,
	"read" boolean DEFAULT false NOT NULL,
	"dismissed" boolean DEFAULT false NOT NULL,
	"sent_email" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "changes" (
	"id" text PRIMARY KEY NOT NULL,
	"competitor_id" text NOT NULL,
	"competitor_page_id" text,
	"snapshot_id" text,
	"type" varchar(64) NOT NULL,
	"title" text NOT NULL,
	"before_text" text DEFAULT '' NOT NULL,
	"after_text" text DEFAULT '' NOT NULL,
	"before_screenshot_url" text,
	"after_screenshot_url" text,
	"ai_explanation" text NOT NULL,
	"why_it_matters" text NOT NULL,
	"competitive_implication" text NOT NULL,
	"recommended_action" text NOT NULL,
	"impact" varchar(16) DEFAULT 'medium' NOT NULL,
	"source_url" text NOT NULL,
	"reviewed" boolean DEFAULT false NOT NULL,
	"detected_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "competitor_pages" (
	"id" text PRIMARY KEY NOT NULL,
	"competitor_id" text NOT NULL,
	"page_type" varchar(64) DEFAULT 'homepage' NOT NULL,
	"url" text NOT NULL,
	"path" text DEFAULT '/' NOT NULL,
	"selector_target" text,
	"requires_browser" boolean DEFAULT false NOT NULL,
	"last_crawled_at" timestamp with time zone,
	"last_snapshot_hash" text,
	"last_screenshot_url" text,
	"discovered_via" varchar(32) DEFAULT 'manual' NOT NULL,
	"status" varchar(32) DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "competitors" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text,
	"name" text NOT NULL,
	"domain" text NOT NULL,
	"logo_url" text,
	"industry" text NOT NULL,
	"monitoring_frequency" varchar(32) DEFAULT 'daily' NOT NULL,
	"status" varchar(32) DEFAULT 'active' NOT NULL,
	"risk_score" integer DEFAULT 50 NOT NULL,
	"changes_count" integer DEFAULT 0 NOT NULL,
	"high_impact_changes_count" integer DEFAULT 0 NOT NULL,
	"last_change_at" timestamp with time zone DEFAULT now() NOT NULL,
	"current_headline" text DEFAULT '',
	"current_positioning" text DEFAULT '',
	"current_pricing_summary" text DEFAULT '',
	"feature_categories" jsonb DEFAULT '[]'::jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "crawl_runs" (
	"id" text PRIMARY KEY NOT NULL,
	"competitor_page_id" text NOT NULL,
	"status" varchar(32) DEFAULT 'pending' NOT NULL,
	"http_status" integer,
	"execution_duration_ms" integer,
	"used_browser_rendering" boolean DEFAULT false,
	"storage_html_key" text,
	"storage_screenshot_key" text,
	"error_message" text,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "global_change_timeline" (
	"id" text PRIMARY KEY NOT NULL,
	"domain" text NOT NULL,
	"page_type" varchar(64) NOT NULL,
	"change_type" varchar(64) NOT NULL,
	"title" text NOT NULL,
	"before_snippet" text,
	"after_snippet" text,
	"before_screenshot_url" text,
	"after_screenshot_url" text,
	"ai_explanation" text NOT NULL,
	"impact" varchar(16) DEFAULT 'medium' NOT NULL,
	"detected_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "global_domains" (
	"id" text PRIMARY KEY NOT NULL,
	"domain" text NOT NULL,
	"name" text NOT NULL,
	"industry" text DEFAULT 'Technology' NOT NULL,
	"logo_url" text,
	"is_admin_tracked" boolean DEFAULT true NOT NULL,
	"tracking_since" timestamp with time zone DEFAULT now() NOT NULL,
	"last_scanned_at" timestamp with time zone DEFAULT now() NOT NULL,
	"total_changes_count" integer DEFAULT 0 NOT NULL,
	"status" varchar(32) DEFAULT 'active' NOT NULL,
	CONSTRAINT "global_domains_domain_unique" UNIQUE("domain")
);
--> statement-breakpoint
CREATE TABLE "global_snapshots" (
	"id" text PRIMARY KEY NOT NULL,
	"domain" text NOT NULL,
	"page_type" varchar(64) NOT NULL,
	"url" text NOT NULL,
	"raw_html_hash" text NOT NULL,
	"screenshot_url" text,
	"text_snippet" text,
	"scanned_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "insights" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text,
	"category" varchar(32) NOT NULL,
	"title" text NOT NULL,
	"summary" text NOT NULL,
	"what_this_means" text NOT NULL,
	"recommended_action" text NOT NULL,
	"confidence" integer DEFAULT 85 NOT NULL,
	"related_competitor_ids" jsonb DEFAULT '[]'::jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "monitoring_jobs" (
	"id" text PRIMARY KEY NOT NULL,
	"competitor_id" text NOT NULL,
	"pages_monitored" integer DEFAULT 1 NOT NULL,
	"last_scan_at" timestamp with time zone DEFAULT now() NOT NULL,
	"next_scan_at" timestamp with time zone DEFAULT now() NOT NULL,
	"status" varchar(32) DEFAULT 'active' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "organizations" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"tier" varchar(32) DEFAULT 'pro' NOT NULL,
	"vault_unlocked_until" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reports" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text,
	"title" text NOT NULL,
	"period" varchar(32) DEFAULT 'weekly' NOT NULL,
	"date_range_label" text NOT NULL,
	"competitors_count" integer DEFAULT 0 NOT NULL,
	"changes_count" integer DEFAULT 0 NOT NULL,
	"high_impact_count" integer DEFAULT 0 NOT NULL,
	"executive_summary" text NOT NULL,
	"sections" jsonb NOT NULL,
	"pdf_storage_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "snapshots" (
	"id" text PRIMARY KEY NOT NULL,
	"competitor_page_id" text NOT NULL,
	"crawl_run_id" text,
	"raw_html_hash" text NOT NULL,
	"clean_text_hash" text NOT NULL,
	"storage_url_html" text,
	"storage_url_screenshot" text,
	"text_content_snippet" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_notification_settings" (
	"user_id" text PRIMARY KEY NOT NULL,
	"high_impact_email" boolean DEFAULT true NOT NULL,
	"weekly_digest_email" boolean DEFAULT true NOT NULL,
	"competitor_added_email" boolean DEFAULT false NOT NULL,
	"slack_webhook_url" text,
	"discord_webhook_url" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"role" varchar(32) DEFAULT 'user' NOT NULL,
	"status" varchar(32) DEFAULT 'active' NOT NULL,
	"last_login_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_change_id_changes_id_fk" FOREIGN KEY ("change_id") REFERENCES "public"."changes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_competitor_id_competitors_id_fk" FOREIGN KEY ("competitor_id") REFERENCES "public"."competitors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "changes" ADD CONSTRAINT "changes_competitor_id_competitors_id_fk" FOREIGN KEY ("competitor_id") REFERENCES "public"."competitors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "changes" ADD CONSTRAINT "changes_competitor_page_id_competitor_pages_id_fk" FOREIGN KEY ("competitor_page_id") REFERENCES "public"."competitor_pages"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "changes" ADD CONSTRAINT "changes_snapshot_id_snapshots_id_fk" FOREIGN KEY ("snapshot_id") REFERENCES "public"."snapshots"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "competitor_pages" ADD CONSTRAINT "competitor_pages_competitor_id_competitors_id_fk" FOREIGN KEY ("competitor_id") REFERENCES "public"."competitors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "competitors" ADD CONSTRAINT "competitors_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crawl_runs" ADD CONSTRAINT "crawl_runs_competitor_page_id_competitor_pages_id_fk" FOREIGN KEY ("competitor_page_id") REFERENCES "public"."competitor_pages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "insights" ADD CONSTRAINT "insights_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "monitoring_jobs" ADD CONSTRAINT "monitoring_jobs_competitor_id_competitors_id_fk" FOREIGN KEY ("competitor_id") REFERENCES "public"."competitors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "snapshots" ADD CONSTRAINT "snapshots_competitor_page_id_competitor_pages_id_fk" FOREIGN KEY ("competitor_page_id") REFERENCES "public"."competitor_pages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "snapshots" ADD CONSTRAINT "snapshots_crawl_run_id_crawl_runs_id_fk" FOREIGN KEY ("crawl_run_id") REFERENCES "public"."crawl_runs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_notification_settings" ADD CONSTRAINT "user_notification_settings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "alerts_comp_idx" ON "alerts" USING btree ("competitor_id");--> statement-breakpoint
CREATE INDEX "alerts_read_idx" ON "alerts" USING btree ("read");--> statement-breakpoint
CREATE INDEX "changes_comp_idx" ON "changes" USING btree ("competitor_id");--> statement-breakpoint
CREATE INDEX "changes_impact_idx" ON "changes" USING btree ("impact");--> statement-breakpoint
CREATE INDEX "changes_detected_idx" ON "changes" USING btree ("detected_at");--> statement-breakpoint
CREATE INDEX "comp_page_idx" ON "competitor_pages" USING btree ("competitor_id");--> statement-breakpoint
CREATE INDEX "competitor_org_idx" ON "competitors" USING btree ("org_id");--> statement-breakpoint
CREATE INDEX "competitor_domain_idx" ON "competitors" USING btree ("domain");--> statement-breakpoint
CREATE INDEX "crawl_runs_page_idx" ON "crawl_runs" USING btree ("competitor_page_id");--> statement-breakpoint
CREATE INDEX "global_timeline_domain_idx" ON "global_change_timeline" USING btree ("domain");--> statement-breakpoint
CREATE INDEX "global_timeline_detected_idx" ON "global_change_timeline" USING btree ("detected_at");--> statement-breakpoint
CREATE INDEX "global_snap_domain_idx" ON "global_snapshots" USING btree ("domain");--> statement-breakpoint
CREATE INDEX "global_snap_scanned_idx" ON "global_snapshots" USING btree ("scanned_at");--> statement-breakpoint
CREATE INDEX "insights_org_idx" ON "insights" USING btree ("org_id");--> statement-breakpoint
CREATE INDEX "monitoring_jobs_comp_idx" ON "monitoring_jobs" USING btree ("competitor_id");--> statement-breakpoint
CREATE INDEX "reports_org_idx" ON "reports" USING btree ("org_id");--> statement-breakpoint
CREATE INDEX "snapshots_page_idx" ON "snapshots" USING btree ("competitor_page_id");