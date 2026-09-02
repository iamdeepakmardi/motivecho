import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/server";

export async function GET(request: Request) {
  try {
    await requireAdmin(request);

    const configStatus = {
      geminiApiKeyConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.length > 20),
      geminiModel: process.env.GEMINI_MODEL || "gemini-2.0-flash",
      resendApiKeyConfigured: Boolean(process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.length > 15),
      resendFromEmail: process.env.RESEND_FROM_EMAIL || "alerts@resend.dev",
      databaseConfigured: Boolean(process.env.DATABASE_URL),
      supabaseStorageConfigured: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY),
      supabaseBucket: process.env.SUPABASE_STORAGE_BUCKET || "competitor-snapshots",
      cloudflareAccountId: process.env.CLOUDFLARE_ACCOUNT_ID ? "configured" : "unset",
      cronSecretConfigured: Boolean(process.env.CRON_SECRET || process.env.INTERNAL_API_SECRET),
      environment: process.env.NODE_ENV || "development",
    };

    return NextResponse.json({
      success: true,
      data: configStatus,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load platform settings";
    const status = message === "UNAUTHORIZED" ? 401 : message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}
