import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),

  DATABASE_URL: z.string().optional(),
  ENABLE_LOCAL_PG: z.string().optional(),

  SESSION_SECRET: z.string().min(32).optional(),
  INTERNAL_API_SECRET: z.string().optional(),
  CRON_SECRET: z.string().optional(),
  ADMIN_RESET_KEY: z.string().optional(),

  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default("gemini-2.0-flash"),

  RESEND_API_KEY: z.string().optional(),
  RESEND_FROM_EMAIL: z.string().default("Competitor Radar <alerts@iamdeepakmardi.xyz>"),
  ALERT_EMAIL: z.string().optional(),
  CONTACT_EMAIL: z.string().optional(),

  STORAGE_PROVIDER: z
    .enum(["supabase", "uploadthing", "local"])
    .default("supabase"),
  SUPABASE_URL: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  SUPABASE_STORAGE_BUCKET: z.string().default("competitor-snapshots"),

  CLOUDFLARE_ACCOUNT_ID: z.string().optional(),
  CLOUDFLARE_API_TOKEN: z.string().optional(),

  NEXT_PUBLIC_APP_URL: z.string().default("http://localhost:3000"),
  NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN: z.string().optional(),
  NEXT_PUBLIC_POSTHOG_HOST: z.string().optional(),
  NEXT_PUBLIC_SENTRY_DSN: z.string().optional(),
  SENTRY_DSN: z.string().optional(),
});



export type Env = z.infer<typeof envSchema>;

function validateEnv(): Env {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");

    if (process.env.NODE_ENV === "production") {
      throw new Error(`Environment validation failed:\n${issues}`);
    }

    console.warn(`⚠️ Environment variable warnings:\n${issues}`);
    return process.env as unknown as Env;
  }

  const data = result.data;

  if (data.NODE_ENV === "production") {
    const missing: string[] = [];
    if (!data.SESSION_SECRET || data.SESSION_SECRET.length < 32) {
      missing.push("SESSION_SECRET (min 32 chars)");
    }
    if (!data.DATABASE_URL) {
      missing.push("DATABASE_URL");
    }
    if (!data.INTERNAL_API_SECRET) {
      missing.push("INTERNAL_API_SECRET");
    }
    if (!data.CRON_SECRET) {
      missing.push("CRON_SECRET");
    }
    if (missing.length > 0) {
      throw new Error(
        `Missing required production environment variables:\n  - ${missing.join("\n  - ")}`,
      );
    }
  }

  return data;
}

export const env = validateEnv();
