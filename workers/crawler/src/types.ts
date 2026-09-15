export interface Env {
  // Bindings
  BROWSER: any; // Cloudflare Browser Rendering binding
  CRAWL_QUEUE: Queue<CrawlJobMessage>;
  DIFF_QUEUE: Queue<DiffJobMessage>;
  EMAIL_QUEUE: Queue<EmailJobMessage>;

  // Environment variables
  DATABASE_URL?: string;
  GEMINI_API_KEY?: string;
  RESEND_API_KEY?: string;
  API_BASE_URL?: string;
  INTERNAL_API_SECRET?: string; // Secret for authenticating Worker → Next.js internal API calls
  CRON_SECRET?: string; // Secret for authenticating Worker → Next.js cron maintenance calls
  ENVIRONMENT?: string;
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  SUPABASE_STORAGE_BUCKET?: string;
}

export interface CrawlJobMessage {
  jobId: string;
  competitorId: string;
  competitorName: string;
  domain: string;
  pageId: string;
  url: string;
  pageType: "homepage" | "pricing" | "features" | "changelog" | "sitemap" | "robots" | "custom";
  requiresBrowser: boolean;
  previousHash?: string;
}

export interface DiffJobMessage {
  competitorId: string;
  competitorName: string;
  domain: string;
  pageId: string;
  url: string;
  pageType: string;
  previousSnapshotKey?: string;
  currentSnapshotKey: string;
  currentScreenshotUrl?: string;
  currentHash: string;
}

export interface EmailJobMessage {
  type: "high_impact_alert" | "weekly_digest";
  recipientEmail: string;
  payload: any;
}
