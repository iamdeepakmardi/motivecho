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

// Active domains tracked by the Global Radar (empty by default; populated via DB or live tracking)
export const SEED_GLOBAL_DOMAINS: GlobalDomainItem[] = [];
