import {
  pgTable,
  text,
  timestamp,
  integer,
  boolean,
  jsonb,
  uuid,
  varchar,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// Organizations / Multi-tenant workspaces
export const organizations = pgTable(
  "organizations",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    tier: varchar("tier", { length: 32 }).notNull().default("free"), // "free" | "pro"
    status: varchar("status", { length: 32 }).notNull().default("active"), // "active" | "suspended"
    maxCompetitorsLimit: integer("max_competitors_limit"),
    vaultUnlockedUntil: timestamp("vault_unlocked_until", {
      withTimezone: true,
    }),
    dodoCustomerId: text("dodo_customer_id"),
    dodoSubscriptionId: text("dodo_subscription_id"),
    subscriptionStatus: varchar("subscription_status", { length: 32 })
      .notNull()
      .default("free"), // "free" | "active" | "on_hold" | "cancelled" | "expired"
    currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
    cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
    industry: text("industry"),
    onboardingCompleted: boolean("onboarding_completed")
      .notNull()
      .default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("orgs_dodo_customer_idx").on(table.dodoCustomerId),
    index("orgs_status_tier_idx").on(table.status, table.tier),
  ],
);

// Users
export const users = pgTable(
  "users",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id").references(() => organizations.id, {
      onDelete: "cascade",
    }),
    email: text("email").notNull().unique(),
    name: text("name").notNull(),
    passwordHash: text("password_hash"),
    emailVerified: boolean("email_verified").notNull().default(false),
    emailVerificationToken: text("email_verification_token"),
    emailVerificationExpires: timestamp("email_verification_expires", {
      withTimezone: true,
    }),
    resetPasswordToken: text("reset_password_token"),
    resetPasswordExpires: timestamp("reset_password_expires", {
      withTimezone: true,
    }),
    avatarUrl: text("avatar_url"),
    role: varchar("role", { length: 32 }).notNull().default("user"), // "admin" | "user" | "viewer"
    status: varchar("status", { length: 32 }).notNull().default("active"), // "active" | "suspended"
    tokenVersion: integer("token_version").notNull().default(1),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("users_org_idx").on(table.orgId),
    index("users_email_idx").on(table.email),
    index("users_reset_token_idx").on(table.resetPasswordToken),
    index("users_email_verif_token_idx").on(table.emailVerificationToken),
  ],
);

// User Notification Preferences
export const userNotificationSettings = pgTable("user_notification_settings", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  highImpactEmail: boolean("high_impact_email").notNull().default(true),
  weeklyDigestEmail: boolean("weekly_digest_email").notNull().default(true),
  competitorAddedEmail: boolean("competitor_added_email")
    .notNull()
    .default(false),
  slackWebhookUrl: text("slack_webhook_url"),
  discordWebhookUrl: text("discord_webhook_url"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// Competitors
export const competitors = pgTable(
  "competitors",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id").references(() => organizations.id, {
      onDelete: "cascade",
    }),
    name: text("name").notNull(),
    domain: text("domain").notNull(),
    logoUrl: text("logo_url"),
    industry: text("industry").notNull(),
    domainType: varchar("domain_type", { length: 32 })
      .notNull()
      .default("competitor"), // "competitor" | "own" | "partner" | "market_signal"
    monitoringFrequency: varchar("monitoring_frequency", { length: 32 })
      .notNull()
      .default("daily"), // "hourly" | "daily" | "weekly"
    status: varchar("status", { length: 32 }).notNull().default("active"), // "active" | "paused" | "error"
    riskScore: integer("risk_score").notNull().default(50),
    changesCount: integer("changes_count").notNull().default(0),
    highImpactChangesCount: integer("high_impact_changes_count")
      .notNull()
      .default(0),
    lastChangeAt: timestamp("last_change_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    currentHeadline: text("current_headline").default(""),
    currentPositioning: text("current_positioning").default(""),
    currentPricingSummary: text("current_pricing_summary").default(""),
    featureCategories: jsonb("feature_categories")
      .$type<string[]>()
      .default([]),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("competitor_org_idx").on(table.orgId),
    index("competitor_domain_idx").on(table.domain),
    index("competitor_domain_type_idx").on(table.domainType),
  ],
);

// Monitored Competitor Pages
export const competitorPages = pgTable(
  "competitor_pages",
  {
    id: text("id").primaryKey(),
    competitorId: text("competitor_id")
      .notNull()
      .references(() => competitors.id, { onDelete: "cascade" }),
    pageType: varchar("page_type", { length: 64 })
      .notNull()
      .default("homepage"), // "homepage" | "pricing" | "features" | "changelog" | "docs" | "landing-page" | "other"
    url: text("url").notNull(),
    path: text("path").notNull().default("/"),
    selectorTarget: text("selector_target"), // optional CSS selector to isolate e.g. .pricing-table
    requiresBrowser: boolean("requires_browser").notNull().default(false),
    lastCrawledAt: timestamp("last_crawled_at", { withTimezone: true }),
    lastSnapshotHash: text("last_snapshot_hash"),
    lastScreenshotUrl: text("last_screenshot_url"),
    discoveredVia: varchar("discovered_via", { length: 32 })
      .notNull()
      .default("manual"), // "sitemap" | "navigation" | "manual"
    status: varchar("status", { length: 32 }).notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("comp_page_idx").on(table.competitorId),
    index("comp_page_comp_status_idx").on(table.competitorId, table.status),
  ],
);

// Crawl Runs / Execution Telemetry
export const crawlRuns = pgTable(
  "crawl_runs",
  {
    id: text("id").primaryKey(),
    competitorPageId: text("competitor_page_id")
      .notNull()
      .references(() => competitorPages.id, { onDelete: "cascade" }),
    status: varchar("status", { length: 32 }).notNull().default("pending"), // "pending" | "crawling" | "completed" | "no_change" | "failed"
    httpStatus: integer("http_status"),
    executionDurationMs: integer("execution_duration_ms"),
    usedBrowserRendering: boolean("used_browser_rendering").default(false),
    storageHtmlKey: text("storage_html_key"),
    storageScreenshotKey: text("storage_screenshot_key"),
    errorMessage: text("error_message"),
    startedAt: timestamp("started_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (table) => [index("crawl_runs_page_idx").on(table.competitorPageId)],
);

// Snapshots (Historical Content Captures)
export const snapshots = pgTable(
  "snapshots",
  {
    id: text("id").primaryKey(),
    competitorPageId: text("competitor_page_id")
      .notNull()
      .references(() => competitorPages.id, { onDelete: "cascade" }),
    crawlRunId: text("crawl_run_id").references(() => crawlRuns.id, {
      onDelete: "set null",
    }),
    rawHtmlHash: text("raw_html_hash").notNull(),
    cleanTextHash: text("clean_text_hash").notNull(),
    storageUrlHtml: text("storage_url_html"),
    storageUrlScreenshot: text("storage_url_screenshot"),
    textContentSnippet: text("text_content_snippet"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("snapshots_page_idx").on(table.competitorPageId),
    index("snapshots_created_at_idx").on(table.createdAt),
    index("snapshots_crawl_run_idx").on(table.crawlRunId),
  ],
);

// Granular Detected Changes
export const changes = pgTable(
  "changes",
  {
    id: text("id").primaryKey(),
    competitorId: text("competitor_id")
      .notNull()
      .references(() => competitors.id, { onDelete: "cascade" }),
    competitorPageId: text("competitor_page_id").references(
      () => competitorPages.id,
      { onDelete: "set null" },
    ),
    snapshotId: text("snapshot_id").references(() => snapshots.id, {
      onDelete: "set null",
    }),
    type: varchar("type", { length: 64 }).notNull(), // "pricing" | "product" | "messaging" | "content" | "homepage" | "landing-page"
    title: text("title").notNull(),
    beforeText: text("before_text").notNull().default(""),
    afterText: text("after_text").notNull().default(""),
    beforeScreenshotUrl: text("before_screenshot_url"),
    afterScreenshotUrl: text("after_screenshot_url"),
    aiExplanation: text("ai_explanation").notNull(),
    whyItMatters: text("why_it_matters").notNull(),
    competitiveImplication: text("competitive_implication").notNull(),
    recommendedAction: text("recommended_action").notNull(),
    motiveDecoded: text("motive_decoded"),
    threatScore: integer("threat_score").notNull().default(50), // 0 to 100
    salesCounterScript: text("sales_counter_script"),
    counterMove: text("counter_move"),
    impact: varchar("impact", { length: 16 }).notNull().default("medium"), // "low" | "medium" | "high"
    sourceUrl: text("source_url").notNull(),
    reviewed: boolean("reviewed").notNull().default(false),
    detectedAt: timestamp("detected_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("changes_comp_idx").on(table.competitorId),
    index("changes_impact_idx").on(table.impact),
    index("changes_threat_score_idx").on(table.threatScore),
    index("changes_detected_idx").on(table.detectedAt),
    index("changes_comp_page_idx").on(table.competitorPageId),
    index("changes_snapshot_idx").on(table.snapshotId),
    index("changes_comp_detected_desc_idx").on(
      table.competitorId,
      table.detectedAt,
    ),
  ],
);

// Strategic Macro Insights
export const insights = pgTable(
  "insights",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id").references(() => organizations.id, {
      onDelete: "cascade",
    }),
    category: varchar("category", { length: 32 }).notNull(), // "pricing" | "product" | "positioning" | "market" | "opportunity" | "threat"
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    whatThisMeans: text("what_this_means").notNull(),
    recommendedAction: text("recommended_action").notNull(),
    confidence: integer("confidence").notNull().default(85),
    relatedCompetitorIds: jsonb("related_competitor_ids")
      .$type<string[]>()
      .default([]),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("insights_org_idx").on(table.orgId)],
);

// Real-Time Alerts
export const alerts = pgTable(
  "alerts",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id").references(() => organizations.id, {
      onDelete: "cascade",
    }),
    changeId: text("change_id").references(() => changes.id, {
      onDelete: "cascade",
    }),
    competitorId: text("competitor_id")
      .notNull()
      .references(() => competitors.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    impact: varchar("impact", { length: 16 }).notNull().default("medium"),
    read: boolean("read").notNull().default(false),
    dismissed: boolean("dismissed").notNull().default(false),
    sentEmail: boolean("sent_email").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("alerts_org_idx").on(table.orgId),
    index("alerts_comp_idx").on(table.competitorId),
    index("alerts_read_idx").on(table.read),
    index("alerts_change_idx").on(table.changeId),
  ],
);

// Executive Reports
export const reports = pgTable(
  "reports",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id").references(() => organizations.id, {
      onDelete: "cascade",
    }),
    title: text("title").notNull(),
    period: varchar("period", { length: 32 }).notNull().default("weekly"), // "weekly" | "monthly" | "custom"
    dateRangeLabel: text("date_range_label").notNull(),
    competitorsCount: integer("competitors_count").notNull().default(0),
    changesCount: integer("changes_count").notNull().default(0),
    highImpactCount: integer("high_impact_count").notNull().default(0),
    executiveSummary: text("executive_summary").notNull(),
    sections: jsonb("sections")
      .$type<{
        biggestChanges: string[];
        pricingMovement: string;
        productMovement: string;
        positioningTrends: string;
        winners: string[];
        threats: string[];
        recommendedActions: string[];
      }>()
      .notNull(),
    pdfStorageUrl: text("pdf_storage_url"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("reports_org_idx").on(table.orgId)],
);

// Monitoring Jobs / Crawl Schedule Queue
export const monitoringJobs = pgTable(
  "monitoring_jobs",
  {
    id: text("id").primaryKey(),
    competitorId: text("competitor_id")
      .notNull()
      .references(() => competitors.id, { onDelete: "cascade" }),
    pagesMonitored: integer("pages_monitored").notNull().default(1),
    lastScanAt: timestamp("last_scan_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    nextScanAt: timestamp("next_scan_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    status: varchar("status", { length: 32 }).notNull().default("active"), // "active" | "paused" | "error"
  },
  (table) => [
    uniqueIndex("monitoring_jobs_comp_uidx").on(table.competitorId),
    index("monitoring_jobs_status_next_scan_idx").on(
      table.status,
      table.nextScanAt,
    ),
  ],
);

// ---------------------------------------------------------------------------
// Radar Vault — Global Timeline & Admin Crawled Domain Registry
// ---------------------------------------------------------------------------

// 1. Admin-managed global domain registry
export const globalDomains = pgTable(
  "global_domains",
  {
    id: text("id").primaryKey(),
    domain: text("domain").notNull().unique(), // "stripe.com"
    name: text("name").notNull(), // "Stripe"
    industry: text("industry").notNull().default("Technology"),
    logoUrl: text("logo_url"),
    isAdminTracked: boolean("is_admin_tracked").notNull().default(true),
    trackingSince: timestamp("tracking_since", { withTimezone: true })
      .defaultNow()
      .notNull(),
    lastScannedAt: timestamp("last_scanned_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    nextScanAt: timestamp("next_scan_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    monitoringFrequency: varchar("monitoring_frequency", { length: 32 })
      .notNull()
      .default("daily"), // "hourly" | "daily" | "weekly"
    totalChangesCount: integer("total_changes_count").notNull().default(0),
    status: varchar("status", { length: 32 }).notNull().default("active"), // "active" | "paused"
  },
  (t) => [
    index("global_domains_status_next_scan_idx").on(t.status, t.nextScanAt),
    index("global_domains_total_changes_idx").on(t.totalChangesCount),
  ],
);

// 2. Global historical snapshots (content states per domain)
export const globalSnapshots = pgTable(
  "global_snapshots",
  {
    id: text("id").primaryKey(),
    domain: text("domain").notNull(),
    pageType: varchar("page_type", { length: 64 }).notNull(),
    url: text("url").notNull(),
    rawHtmlHash: text("raw_html_hash").notNull(),
    screenshotUrl: text("screenshot_url"),
    textSnippet: text("text_snippet"),
    scannedAt: timestamp("scanned_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("global_snap_domain_idx").on(t.domain),
    index("global_snap_scanned_idx").on(t.scannedAt),
  ],
);

// 3. Global change timeline — the premium monetized asset
export const globalChangeTimeline = pgTable(
  "global_change_timeline",
  {
    id: text("id").primaryKey(),
    domain: text("domain").notNull(), // "stripe.com"
    pageType: varchar("page_type", { length: 64 }).notNull(),
    changeType: varchar("change_type", { length: 64 }).notNull(), // "pricing" | "product" | "messaging"
    title: text("title").notNull(),
    beforeSnippet: text("before_snippet"),
    afterSnippet: text("after_snippet"),
    beforeScreenshotUrl: text("before_screenshot_url"),
    afterScreenshotUrl: text("after_screenshot_url"),
    aiExplanation: text("ai_explanation").notNull(),
    impact: varchar("impact", { length: 16 }).notNull().default("medium"),
    detectedAt: timestamp("detected_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("global_timeline_domain_idx").on(t.domain),
    index("global_timeline_detected_idx").on(t.detectedAt),
    index("global_timeline_domain_detected_idx").on(t.domain, t.detectedAt),
  ],
);

// 4. Global domain pages / routes registry — preserves all sitemap & discovered routes
export const globalDomainPages = pgTable(
  "global_domain_pages",
  {
    id: text("id").primaryKey(),
    domain: text("domain").notNull(), // "stripe.com"
    url: text("url").notNull(),
    path: text("path").notNull().default("/"),
    pageType: varchar("page_type", { length: 64 })
      .notNull()
      .default("homepage"),
    discoveredVia: varchar("discovered_via", { length: 32 })
      .notNull()
      .default("sitemap"), // "sitemap" | "navigation" | "manual"
    lastCrawledAt: timestamp("last_crawled_at", { withTimezone: true }),
    lastSnapshotHash: text("last_snapshot_hash"),
    lastScreenshotUrl: text("last_screenshot_url"),
    status: varchar("status", { length: 32 }).notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("global_domain_pages_domain_idx").on(t.domain),
    index("global_domain_pages_url_idx").on(t.url),
    index("global_domain_pages_status_idx").on(t.status),
  ],
);

// ---------------------------------------------------------------------------
// Audit Logs (Enterprise Compliance & Event Tracking)
// ---------------------------------------------------------------------------
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id").references(() => organizations.id, {
      onDelete: "cascade",
    }),
    userId: text("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    action: varchar("action", { length: 64 }).notNull(),
    actorEmail: text("actor_email").notNull(),
    targetType: varchar("target_type", { length: 32 }).notNull(),
    targetId: text("target_id"),
    details: jsonb("details").$type<Record<string, unknown>>().default({}),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("audit_logs_org_idx").on(table.orgId),
    index("audit_logs_action_idx").on(table.action),
    index("audit_logs_created_idx").on(table.createdAt),
    index("audit_logs_user_idx").on(table.userId),
  ],
);

// ---------------------------------------------------------------------------
// Platform Settings & Runtime Controls
// ---------------------------------------------------------------------------
export const platformSettings = pgTable("platform_settings", {
  key: varchar("key", { length: 64 }).primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// ---------------------------------------------------------------------------
// Dodo Payments Billing Transactions Ledger
// ---------------------------------------------------------------------------
export const billingTransactions = pgTable(
  "billing_transactions",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    dodoPaymentId: text("dodo_payment_id"),
    dodoSubscriptionId: text("dodo_subscription_id"),
    dodoCustomerId: text("dodo_customer_id"),
    amount: integer("amount").notNull(), // in cents (e.g. 2450 = $24.50)
    currency: varchar("currency", { length: 8 }).notNull().default("USD"),
    status: varchar("status", { length: 32 }).notNull().default("succeeded"),
    invoiceUrl: text("invoice_url"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("billing_txn_org_idx").on(table.orgId),
    index("billing_txn_sub_idx").on(table.dodoSubscriptionId),
    index("billing_txn_payment_idx").on(table.dodoPaymentId),
  ],
);

// ---------------------------------------------------------------------------
// Shared Vault Architecture (Global Domain Crawl Pool)
// ---------------------------------------------------------------------------

// 1. Canonical domains tracked globally across all workspaces
export const vaultDomains = pgTable(
  "vault_domains",
  {
    id: text("id").primaryKey(),
    canonicalDomain: text("canonical_domain").notNull().unique(), // e.g. "stripe.com"
    name: text("name").notNull(), // e.g. "Stripe"
    industry: text("industry").notNull().default("Technology"),
    logoUrl: text("logo_url"),
    crawlStatus: varchar("crawl_status", { length: 32 })
      .notNull()
      .default("active"), // "active" | "frozen" | "failed"
    failureReason: text("failure_reason"),
    retryCount: integer("retry_count").notNull().default(0),
    nextRetryAt: timestamp("next_retry_at", { withTimezone: true }),
    firstSeenAt: timestamp("first_seen_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("vault_domains_domain_uidx").on(table.canonicalDomain),
    index("vault_domains_crawl_status_idx").on(table.crawlStatus),
  ],
);

// 2. Canonical pages per domain (homepage, pricing, changelog, etc.)
export const vaultPages = pgTable(
  "vault_pages",
  {
    id: text("id").primaryKey(),
    vaultDomainId: text("vault_domain_id")
      .notNull()
      .references(() => vaultDomains.id, { onDelete: "cascade" }),
    pageType: varchar("page_type", { length: 64 })
      .notNull()
      .default("homepage"), // "homepage" | "pricing" | "features" | "changelog" | "security" | "terms" | "docs" | "other"
    sourceUrl: text("source_url").notNull(),
    path: text("path").notNull().default("/"),
    crawlFrequency: varchar("crawl_frequency", { length: 32 })
      .notNull()
      .default("daily"), // "hourly" | "daily" | "weekly" (dynamically derived)
    lastCrawledAt: timestamp("last_crawled_at", { withTimezone: true }),
    lastCrawlStatus: varchar("last_crawl_status", { length: 32 })
      .notNull()
      .default("pending"), // "pending" | "crawling" | "completed" | "failed"
    lastSnapshotHash: text("last_snapshot_hash"),
    lastScreenshotUrl: text("last_screenshot_url"),
    failureReason: text("failure_reason"),
    retryCount: integer("retry_count").notNull().default(0),
    nextRetryAt: timestamp("next_retry_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("vault_pages_domain_pagetype_uidx").on(
      table.vaultDomainId,
      table.pageType,
    ),
    index("vault_pages_domain_idx").on(table.vaultDomainId),
    index("vault_pages_crawl_status_idx").on(table.lastCrawlStatus),
  ],
);

// 3. Historical snapshots (screenshots + extracted text + diffs) per vault page
export const vaultSnapshots = pgTable(
  "vault_snapshots",
  {
    id: text("id").primaryKey(),
    vaultPageId: text("vault_page_id")
      .notNull()
      .references(() => vaultPages.id, { onDelete: "cascade" }),
    timestamp: timestamp("timestamp", { withTimezone: true })
      .defaultNow()
      .notNull(),
    screenshotUrl: text("screenshot_url"),
    storageUrlHtml: text("storage_url_html"),
    rawHtmlHash: text("raw_html_hash").notNull(),
    cleanTextHash: text("clean_text_hash").notNull(),
    extractedText: text("extracted_text"),
    diffFromPrevious: jsonb("diff_from_previous").$type<
      Record<string, unknown> | string | null
    >(),
    httpStatus: integer("http_status").default(200),
    executionDurationMs: integer("execution_duration_ms").default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("vault_snapshots_page_idx").on(table.vaultPageId),
    index("vault_snapshots_timestamp_idx").on(table.timestamp),
  ],
);

// 4. Join table: users & workspaces tracking canonical vault domains
export const userTrackedCompetitors = pgTable(
  "user_tracked_competitors",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    orgId: text("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    vaultDomainId: text("vault_domain_id")
      .notNull()
      .references(() => vaultDomains.id, { onDelete: "cascade" }),
    customName: text("custom_name"),
    trackedPageTypes: jsonb("tracked_page_types")
      .$type<string[]>()
      .notNull()
      .default(["homepage"]),
    monitoringFrequency: varchar("monitoring_frequency", { length: 32 })
      .notNull()
      .default("daily"), // "hourly" | "daily" | "weekly"
    addedAt: timestamp("added_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    removedAt: timestamp("removed_at", { withTimezone: true }), // null = active; set = soft-untracked
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("user_tracked_org_idx").on(table.orgId),
    index("user_tracked_user_idx").on(table.userId),
    index("user_tracked_domain_idx").on(table.vaultDomainId),
    index("user_tracked_org_domain_idx").on(table.orgId, table.vaultDomainId),
  ],
);

// 5. Private user-specific outputs: AI motive analysis, battlecards, counter-scripts, notes
export const userSnapshotAnalyses = pgTable(
  "user_snapshot_analyses",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    orgId: text("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    vaultSnapshotId: text("vault_snapshot_id")
      .notNull()
      .references(() => vaultSnapshots.id, { onDelete: "cascade" }),
    vaultDomainId: text("vault_domain_id")
      .notNull()
      .references(() => vaultDomains.id, { onDelete: "cascade" }),
    aiExplanation: text("ai_explanation").notNull(),
    whyItMatters: text("why_it_matters").notNull().default(""),
    competitiveImplication: text("competitive_implication")
      .notNull()
      .default(""),
    recommendedAction: text("recommended_action").notNull().default(""),
    threatScore: integer("threat_score").notNull().default(50),
    salesCounterScript: text("sales_counter_script"),
    counterMove: text("counter_move"),
    motiveDecoded: text("motive_decoded"),
    personalNotes: text("personal_notes"),
    tags: jsonb("tags").$type<string[]>().default([]),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("user_snap_analysis_user_idx").on(table.userId),
    index("user_snap_analysis_org_idx").on(table.orgId),
    index("user_snap_analysis_snap_idx").on(table.vaultSnapshotId),
    index("user_snap_analysis_domain_idx").on(table.vaultDomainId),
  ],
);
