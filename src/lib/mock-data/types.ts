export interface CompetitorPage {
  id: string;
  competitorId: string;
  url: string;
  path: string;
  pageType:
    | "homepage"
    | "pricing"
    | "features"
    | "changelog"
    | "docs"
    | "landing-page"
    | "other";
  status: "active" | "paused" | "error";
  lastHash?: string;
  lastScreenshotUrl?: string;
  lastCrawledAt?: string;
  discoveredVia: "sitemap" | "navigation" | "manual";
  lastCrawlStatus?: "completed" | "no_change" | "failed" | "pending";
  lastCrawlError?: string;
}

export interface Competitor {
  id: string;
  orgId?: string;
  name: string;
  domain: string;
  logoUrl?: string;
  industry: string;
  domainType?: "competitor" | "own" | "partner" | "market_signal";
  monitoringFrequency: "hourly" | "daily" | "weekly";
  status: "active" | "paused" | "error";
  riskScore: number;
  changesCount: number;
  highImpactChangesCount: number;
  lastChangeAt: string;
  currentHeadline: string;
  currentPositioning: string;
  currentPricingSummary: string;
  featureCategories: string[];
  pages?: CompetitorPage[];
  createdAt?: string;
}

export interface Change {
  id: string;
  competitorId: string;
  competitorPageId?: string;
  pagePath?: string;
  type:
    | "pricing"
    | "product"
    | "messaging"
    | "content"
    | "homepage"
    | "landing-page";
  title: string;
  before: string;
  after: string;
  beforeScreenshotUrl?: string;
  afterScreenshotUrl?: string;
  aiExplanation: string;
  whyItMatters: string;
  competitiveImplication: string;
  recommendedAction: string;
  motiveDecoded?: string;
  threatScore?: number; // 0 to 100
  salesCounterScript?: string;
  counterMove?: string;
  impact: "low" | "medium" | "high";
  detectedAt: string;
  sourceUrl: string;
  reviewed: boolean;
}

export interface Insight {
  id: string;
  category:
    | "pricing"
    | "product"
    | "positioning"
    | "market"
    | "opportunity"
    | "threat";
  title: string;
  summary: string;
  whatThisMeans: string;
  recommendedAction: string;
  confidence: number;
  relatedCompetitorIds: string[];
  createdAt: string;
}

export interface Alert {
  id: string;
  changeId: string;
  competitorId: string;
  title: string;
  impact: "low" | "medium" | "high";
  read: boolean;
  dismissed: boolean;
  createdAt: string;
}

export interface Report {
  id: string;
  title: string;
  period: "weekly" | "monthly" | "custom";
  dateRangeLabel: string;
  competitorsCount: number;
  changesCount: number;
  highImpactCount: number;
  executiveSummary: string;
  sections: {
    biggestChanges: string[];
    pricingMovement: string;
    productMovement: string;
    positioningTrends: string;
    winners: string[];
    threats: string[];
    recommendedActions: string[];
  };
  createdAt: string;
}

export interface MonitoringJob {
  id: string;
  competitorId: string;
  pagesMonitored: number;
  lastScanAt: string;
  nextScanAt: string;
  status: "active" | "paused" | "error";
}
