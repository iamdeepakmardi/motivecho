export interface Env {
  BROWSER: any; // Cloudflare Browser Rendering binding
  CRAWL_QUEUE?: {
    send: (
      msg: CrawlJobMessage,
      options?: { delaySeconds?: number },
    ) => Promise<void>;
    sendBatch: (
      messages: Array<{ body: CrawlJobMessage; delaySeconds?: number }>,
    ) => Promise<void>;
  };

  // Environment variables
  GROQ_API_KEY?: string;
  GROQ_MODEL?: string;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  API_BASE_URL?: string; // e.g. "https://motivecho.com"
  INTERNAL_API_SECRET?: string;
  ENVIRONMENT?: string;
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  SUPABASE_STORAGE_BUCKET?: string;
  SENTRY_DSN?: string;
  CRON_HEARTBEAT_URL?: string;
}

export interface CrawlJobMessage {
  jobId: string;
  domainId: string;
  canonicalDomain: string;
  domainName: string;
  pageId: string;
  url: string;
  pageType:
    | "homepage"
    | "pricing"
    | "changelog"
    | "security"
    | "terms"
    | "sitemap"
    | "robots"
    | "custom";
  previousHash?: string;
  previousText?: string;
  previousScreenshotUrl?: string | null;
  targetSelector?: string;
  relevancePrompt?: string;
  delaySeconds?: number;
}

export interface CrawlResult {
  rawHtml: string;
  cleanText: string;
  sha256Hash: string;
  screenshotBuffer?: Uint8Array | ArrayBuffer;
  httpStatus: number;
  usedBrowser: boolean;
  visualDiff?: {
    visualDiffPercentage: number;
    isVisuallyChanged: boolean;
  };
}
