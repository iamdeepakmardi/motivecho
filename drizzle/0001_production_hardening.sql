ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "industry" text;
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "onboarding_completed" boolean NOT NULL DEFAULT false;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "email_verification_token" text;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "email_verification_expires" timestamptz;
