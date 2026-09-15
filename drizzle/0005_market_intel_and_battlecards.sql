-- Migration: 0005_market_intel_and_battlecards.sql
-- Adds domain_type to competitors
-- Adds motive_decoded, threat_score, sales_counter_script, counter_move to changes

ALTER TABLE "competitors" ADD COLUMN IF NOT EXISTS "domain_type" varchar(32) DEFAULT 'competitor' NOT NULL;
CREATE INDEX IF NOT EXISTS "competitor_domain_type_idx" ON "competitors" ("domain_type");

ALTER TABLE "changes" ADD COLUMN IF NOT EXISTS "motive_decoded" text;
ALTER TABLE "changes" ADD COLUMN IF NOT EXISTS "threat_score" integer DEFAULT 50 NOT NULL;
ALTER TABLE "changes" ADD COLUMN IF NOT EXISTS "sales_counter_script" text;
ALTER TABLE "changes" ADD COLUMN IF NOT EXISTS "counter_move" text;
CREATE INDEX IF NOT EXISTS "changes_threat_score_idx" ON "changes" ("threat_score");
