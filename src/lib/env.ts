import { z } from "zod";

const envSchema = z.object({
  // Node Environment
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),

  // Database Connection
  DATABASE_URL: z.string().optional(),
  ENABLE_LOCAL_PG: z.string().optional(),

  // Authentication & Security
  SESSION_SECRET: z
    .string()
    .min(16)
    .default("competitor-radar-super-secret-auth-key-2026"),
  INTERNAL_API_SECRET: z.string().optional(),
  CRON_SECRET: z.string().optional(),
  ADMIN_RESET_KEY: z.string().optional(),

  // Google Gemini AI
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default("gemini-2.0-flash"),

  // Resend Email Integration
  RESEND_API_KEY: z.string().optional(),
  RESEND_FROM_EMAIL: z.string().default("Competitor Radar <alerts@resend.dev>"),
  ALERT_EMAIL: z.string().optional(),
  CONTACT_EMAIL: z.string().optional(),

  // Supabase / S3 Storage
  STORAGE_PROVIDER: z
    .enum(["supabase", "uploadthing", "local"])
    .default("supabase"),
  SUPABASE_URL: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  SUPABASE_STORAGE_BUCKET: z.string().default("competitor-snapshots"),

  // Cloudflare
  CLOUDFLARE_ACCOUNT_ID: z.string().optional(),
  CLOUDFLARE_API_TOKEN: z.string().optional(),

  // Application URLs
  NEXT_PUBLIC_APP_URL: z.string().default("http://localhost:3000"),
});

export type Env = z.infer<typeof envSchema>;

function validateEnv(): Env {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    console.warn(
      "⚠️ Environment variable configuration warnings:\n" +
        result.error.issues
          .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
          .join("\n"),
    );
    return process.env as unknown as Env;
  }

  return result.data;
}

export const env = validateEnv();
