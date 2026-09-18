-- Migration: Shared Vault Architecture (Global Domain Crawl Pool)
-- Target Tables: vault_domains, vault_pages, vault_snapshots, user_tracked_competitors, user_snapshot_analyses

CREATE TABLE IF NOT EXISTS "vault_domains" (
	"id" text PRIMARY KEY NOT NULL,
	"canonical_domain" text NOT NULL,
	"name" text NOT NULL,
	"industry" text DEFAULT 'Technology' NOT NULL,
	"logo_url" text,
	"crawl_status" varchar(32) DEFAULT 'active' NOT NULL,
	"failure_reason" text,
	"retry_count" integer DEFAULT 0 NOT NULL,
	"next_retry_at" timestamp with time zone,
	"first_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "vault_domains_domain_uidx" ON "vault_domains" ("canonical_domain");
CREATE INDEX IF NOT EXISTS "vault_domains_crawl_status_idx" ON "vault_domains" ("crawl_status");

CREATE TABLE IF NOT EXISTS "vault_pages" (
	"id" text PRIMARY KEY NOT NULL,
	"vault_domain_id" text NOT NULL REFERENCES "vault_domains"("id") ON DELETE CASCADE,
	"page_type" varchar(64) DEFAULT 'homepage' NOT NULL,
	"source_url" text NOT NULL,
	"path" text DEFAULT '/' NOT NULL,
	"crawl_frequency" varchar(32) DEFAULT 'daily' NOT NULL,
	"last_crawled_at" timestamp with time zone,
	"last_crawl_status" varchar(32) DEFAULT 'pending' NOT NULL,
	"last_snapshot_hash" text,
	"last_screenshot_url" text,
	"failure_reason" text,
	"retry_count" integer DEFAULT 0 NOT NULL,
	"next_retry_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "vault_pages_domain_pagetype_uidx" ON "vault_pages" ("vault_domain_id", "page_type");
CREATE INDEX IF NOT EXISTS "vault_pages_domain_idx" ON "vault_pages" ("vault_domain_id");
CREATE INDEX IF NOT EXISTS "vault_pages_crawl_status_idx" ON "vault_pages" ("last_crawl_status");

CREATE TABLE IF NOT EXISTS "vault_snapshots" (
	"id" text PRIMARY KEY NOT NULL,
	"vault_page_id" text NOT NULL REFERENCES "vault_pages"("id") ON DELETE CASCADE,
	"timestamp" timestamp with time zone DEFAULT now() NOT NULL,
	"screenshot_url" text,
	"storage_url_html" text,
	"raw_html_hash" text NOT NULL,
	"clean_text_hash" text NOT NULL,
	"extracted_text" text,
	"diff_from_previous" jsonb,
	"http_status" integer DEFAULT 200,
	"execution_duration_ms" integer DEFAULT 0,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "vault_snapshots_page_idx" ON "vault_snapshots" ("vault_page_id");
CREATE INDEX IF NOT EXISTS "vault_snapshots_timestamp_idx" ON "vault_snapshots" ("timestamp");

CREATE TABLE IF NOT EXISTS "user_tracked_competitors" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
	"org_id" text NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE,
	"vault_domain_id" text NOT NULL REFERENCES "vault_domains"("id") ON DELETE CASCADE,
	"custom_name" text,
	"tracked_page_types" jsonb DEFAULT '["homepage"]'::jsonb NOT NULL,
	"monitoring_frequency" varchar(32) DEFAULT 'daily' NOT NULL,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL,
	"removed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "user_tracked_org_idx" ON "user_tracked_competitors" ("org_id");
CREATE INDEX IF NOT EXISTS "user_tracked_user_idx" ON "user_tracked_competitors" ("user_id");
CREATE INDEX IF NOT EXISTS "user_tracked_domain_idx" ON "user_tracked_competitors" ("vault_domain_id");
CREATE INDEX IF NOT EXISTS "user_tracked_org_domain_idx" ON "user_tracked_competitors" ("org_id", "vault_domain_id");

CREATE TABLE IF NOT EXISTS "user_snapshot_analyses" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
	"org_id" text NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE,
	"vault_snapshot_id" text NOT NULL REFERENCES "vault_snapshots"("id") ON DELETE CASCADE,
	"vault_domain_id" text NOT NULL REFERENCES "vault_domains"("id") ON DELETE CASCADE,
	"ai_explanation" text NOT NULL,
	"why_it_matters" text DEFAULT '' NOT NULL,
	"competitive_implication" text DEFAULT '' NOT NULL,
	"recommended_action" text DEFAULT '' NOT NULL,
	"threat_score" integer DEFAULT 50 NOT NULL,
	"sales_counter_script" text,
	"counter_move" text,
	"motive_decoded" text,
	"personal_notes" text,
	"tags" jsonb DEFAULT '[]'::jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "user_snap_analysis_user_idx" ON "user_snapshot_analyses" ("user_id");
CREATE INDEX IF NOT EXISTS "user_snap_analysis_org_idx" ON "user_snapshot_analyses" ("org_id");
CREATE INDEX IF NOT EXISTS "user_snap_analysis_snap_idx" ON "user_snapshot_analyses" ("vault_snapshot_id");
CREATE INDEX IF NOT EXISTS "user_snap_analysis_domain_idx" ON "user_snapshot_analyses" ("vault_domain_id");
