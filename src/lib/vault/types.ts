export interface GlobalDomainItem {
  id: string;
  domain: string;
  name: string;
  industry: string;
  logoUrl?: string | null;
  isAdminTracked: boolean;
  trackingSince: string;
  lastScannedAt: string;
  nextScanAt?: string;
  monitoringFrequency?: "hourly" | "daily" | "weekly";
  totalChangesCount: number;
  status: "active" | "paused";
}

export interface GlobalTimelineItem {
  id: string;
  domain: string;
  pageType: string;
  changeType: string; // "pricing" | "product" | "messaging"
  title: string;
  beforeSnippet?: string | null;
  afterSnippet?: string | null;
  beforeScreenshotUrl?: string | null;
  afterScreenshotUrl?: string | null;
  aiExplanation: string;
  impact: "low" | "medium" | "high";
  detectedAt: string;
  isLocked?: boolean;
}

// Zero fake changes — timeline only populates when real crawl comparisons execute
export const SEED_GLOBAL_TIMELINE: Record<string, GlobalTimelineItem[]> = {};

// Active domains tracked by the Global Radar (starting with user's live deployment heirviewhq.com)
export const SEED_GLOBAL_DOMAINS: GlobalDomainItem[] = [
  {
    id: "gdom-heirview",
    domain: "heirviewhq.com",
    name: "Auto WhatsApp (Heirview)",
    industry: "AI & Automation",
    logoUrl: "https://heirviewhq.com/favicon.ico",
    isAdminTracked: true,
    trackingSince: new Date().toISOString(),
    lastScannedAt: new Date().toISOString(),
    totalChangesCount: 0,
    status: "active",
  },
  {
    id: "gdom-stripe",
    domain: "stripe.com",
    name: "Stripe",
    industry: "Fintech",
    logoUrl: "https://stripe.com/favicon.ico",
    isAdminTracked: true,
    trackingSince: new Date().toISOString(),
    lastScannedAt: new Date().toISOString(),
    totalChangesCount: 0,
    status: "active",
  },
  {
    id: "gdom-linear",
    domain: "linear.app",
    name: "Linear",
    industry: "Productivity",
    logoUrl: "https://linear.app/favicon.ico",
    isAdminTracked: true,
    trackingSince: new Date().toISOString(),
    lastScannedAt: new Date().toISOString(),
    totalChangesCount: 0,
    status: "active",
  },
  {
    id: "gdom-cloudflare",
    domain: "cloudflare.com",
    name: "Cloudflare",
    industry: "Infrastructure",
    logoUrl: "https://cloudflare.com/favicon.ico",
    isAdminTracked: true,
    trackingSince: new Date().toISOString(),
    lastScannedAt: new Date().toISOString(),
    totalChangesCount: 0,
    status: "active",
  },
];
