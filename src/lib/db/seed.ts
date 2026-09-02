import "dotenv/config";
import { db, schema } from "./index";

export async function resetAndSeedDatabase() {
  if (!db) {
    console.error("Database client is not available.");
    return;
  }

  console.log("🧹 Cleaning and resetting database tables...");

  try {
    // Delete in reverse dependency order
    await db.delete(schema.crawlRuns);
    await db.delete(schema.snapshots);
    await db.delete(schema.alerts);
    await db.delete(schema.changes);
    await db.delete(schema.insights);
    await db.delete(schema.reports);
    await db.delete(schema.monitoringJobs);
    await db.delete(schema.competitorPages);
    await db.delete(schema.competitors);
    await db.delete(schema.userNotificationSettings);
    await db.delete(schema.users);
    await db.delete(schema.organizations);
  } catch (err) {
    console.warn("Table cleanup notice (tables may be empty):", err);
  }

  console.log("🌱 Seeding database with fresh visual data & screenshots...");

  // 1. Organization
  await db.insert(schema.organizations).values({
    id: "default-org",
    name: "Acme HQ",
    tier: "pro",
  }).onConflictDoNothing();

  // 2. User
  await db.insert(schema.users).values({
    id: "user-1",
    orgId: "default-org",
    email: "demo@example.com",
    name: "Alex Vance",
    role: "admin",
    status: "active",
  }).onConflictDoNothing();

  // 3. User Notification Preferences
  await db.insert(schema.userNotificationSettings).values({
    userId: "user-1",
    highImpactEmail: true,
    weeklyDigestEmail: true,
    competitorAddedEmail: false,
    slackWebhookUrl: null,
    discordWebhookUrl: null,
  }).onConflictDoNothing();

  // 4. Competitors
  const competitorsData = [
    {
      id: "comp-linear",
      orgId: "default-org",
      name: "Linear",
      domain: "linear.app",
      logoUrl: "https://linear.app/favicon.ico",
      industry: "Issue Tracking & Project Management",
      monitoringFrequency: "daily",
      status: "active",
      riskScore: 78,
      changesCount: 6,
      highImpactChangesCount: 2,
      lastChangeAt: new Date(Date.now() - 2 * 3600 * 1000),
      currentHeadline: "Linear — The issue tracking tool you'll actually enjoy using",
      currentPositioning: "Streamlined project management for modern software teams",
      currentPricingSummary: "Free tier, $8/user Standard, $14/user Plus, Enterprise SLA",
      featureCategories: ["Issue Tracking", "Cycles", "Roadmaps", "Insights", "Enterprise SLA"],
    },
    {
      id: "comp-notion",
      orgId: "default-org",
      name: "Notion",
      domain: "notion.so",
      logoUrl: "https://notion.so/favicon.ico",
      industry: "Productivity & Knowledge Management",
      monitoringFrequency: "daily",
      status: "active",
      riskScore: 65,
      changesCount: 4,
      highImpactChangesCount: 1,
      lastChangeAt: new Date(Date.now() - 6 * 3600 * 1000),
      currentHeadline: "Your connected workspace for wiki, docs & projects with built-in AI",
      currentPositioning: "All-in-one productivity suite with AI native capabilities",
      currentPricingSummary: "Free tier, Plus $10/mo, Business $15/mo (AI bundled $0)",
      featureCategories: ["Wikis", "Docs", "Projects", "Notion AI", "Calendar"],
    },
    {
      id: "comp-raycast",
      orgId: "default-org",
      name: "Raycast",
      domain: "raycast.com",
      logoUrl: "https://raycast.com/favicon.ico",
      industry: "Developer Utilities & Productivity",
      monitoringFrequency: "hourly",
      status: "active",
      riskScore: 42,
      changesCount: 3,
      highImpactChangesCount: 0,
      lastChangeAt: new Date(Date.now() - 24 * 3600 * 1000),
      currentHeadline: "Raycast — Supercharged productivity launcher for Mac & Windows",
      currentPositioning: "Extensible spotlight replacement with cross-platform AI agent integration",
      currentPricingSummary: "Free tier, Pro $8/mo, Advanced AI $16/mo",
      featureCategories: [
        "Launcher",
        "Extensions",
        "AI Chat",
        "Snippets",
        "Window Management",
        "Windows Preview",
      ],
    },
  ];

  for (const comp of competitorsData) {
    await db.insert(schema.competitors).values(comp);
  }

  // 5. Competitor Pages with authentic screenshot URLs
  const pagesData = [
    {
      id: "page-linear-home",
      competitorId: "comp-linear",
      pageType: "homepage",
      url: "https://linear.app",
      path: "/",
      status: "active",
      discoveredVia: "manual",
      lastScreenshotUrl: "/screenshots/linear-pricing-before.svg",
      lastCrawledAt: new Date(Date.now() - 2 * 3600 * 1000),
    },
    {
      id: "page-linear-pricing",
      competitorId: "comp-linear",
      pageType: "pricing",
      url: "https://linear.app/pricing",
      path: "/pricing",
      status: "active",
      discoveredVia: "sitemap",
      lastScreenshotUrl: "/screenshots/linear-pricing-after.svg",
      lastCrawledAt: new Date(Date.now() - 2 * 3600 * 1000),
    },
    {
      id: "page-notion-pricing",
      competitorId: "comp-notion",
      pageType: "pricing",
      url: "https://notion.so/pricing",
      path: "/pricing",
      status: "active",
      discoveredVia: "manual",
      lastScreenshotUrl: "/screenshots/notion-pricing-after.svg",
      lastCrawledAt: new Date(Date.now() - 6 * 3600 * 1000),
    },
    {
      id: "page-raycast-pricing",
      competitorId: "comp-raycast",
      pageType: "pricing",
      url: "https://raycast.com",
      path: "/",
      status: "active",
      discoveredVia: "manual",
      lastScreenshotUrl: "/screenshots/raycast-after.svg",
      lastCrawledAt: new Date(Date.now() - 24 * 3600 * 1000),
    },
  ];

  for (const page of pagesData) {
    await db.insert(schema.competitorPages).values(page);
  }

  // 6. Granular Detected Changes with DISTINCT BEFORE & AFTER Screenshots
  const changesData = [
    {
      id: "change-linear-pricing-increase",
      competitorId: "comp-linear",
      competitorPageId: "page-linear-pricing",
      type: "pricing",
      title: "Linear introduces new Enterprise tier with SOC2 Type II SLA",
      beforeText: "Standard: $8/user/mo\nPlus: $14/user/mo",
      afterText:
        "Standard: $8/user/mo\nPlus: $14/user/mo\nEnterprise: Custom pricing with 99.99% uptime SLA & dedicated SAML SSO",
      beforeScreenshotUrl: "/screenshots/linear-pricing-before.svg",
      afterScreenshotUrl: "/screenshots/linear-pricing-after.svg",
      aiExplanation:
        "Linear added a dedicated Enterprise plan to capture upper-market software engineering teams requiring compliance guarantees.",
      whyItMatters:
        "Direct threat to enterprise sales pipelines where SOC2 compliance was previously a differentiator.",
      competitiveImplication:
        "Must emphasize automated migration tooling and personalized customer success to protect key accounts.",
      recommendedAction:
        "Equip sales reps with updated battlecards comparing Linear Enterprise SLA with our offering.",
      impact: "high",
      sourceUrl: "https://linear.app/pricing",
      reviewed: false,
      detectedAt: new Date(Date.now() - 2 * 3600 * 1000),
    },
    {
      id: "change-notion-ai-bundle",
      competitorId: "comp-notion",
      competitorPageId: "page-notion-pricing",
      type: "pricing",
      title: "Notion bundles AI into Business tier at no additional cost",
      beforeText: "Notion AI add-on: $8/user/mo on all paid plans",
      afterText:
        "Notion AI included at no extra charge on Business and Enterprise tiers (Claude 3.5 Sonnet & GPT-4o search)",
      beforeScreenshotUrl: "/screenshots/notion-pricing-before.svg",
      afterScreenshotUrl: "/screenshots/notion-pricing-after.svg",
      aiExplanation:
        "Notion removed the $8/mo standalone AI add-on fee for Business customers, bundling Claude 3.5 Sonnet and GPT-4o capabilities directly into the $15/seat plan.",
      whyItMatters:
        "Increases price pressure on productivity tools selling separate AI credits.",
      competitiveImplication:
        "Reduces cost barrier for mid-market teams adopting AI writing & workspace search.",
      recommendedAction:
        "Highlight our domain-specific agent accuracy over generic LLM summarization.",
      impact: "high",
      sourceUrl: "https://notion.so/pricing",
      reviewed: false,
      detectedAt: new Date(Date.now() - 6 * 3600 * 1000),
    },
    {
      id: "change-raycast-windows",
      competitorId: "comp-raycast",
      competitorPageId: "page-raycast-pricing",
      type: "product",
      title: "Raycast launches waitlist for Windows release",
      beforeText: "Raycast for macOS\nSupercharged productivity for Mac.",
      afterText:
        "Raycast for macOS & Windows (Early Access Waitlist)\nSupercharged productivity for Mac & Windows.",
      beforeScreenshotUrl: "/screenshots/raycast-before.svg",
      afterScreenshotUrl: "/screenshots/raycast-after.svg",
      aiExplanation:
        "Raycast is expanding beyond Apple ecosystem to capture enterprise Windows engineering teams with a dedicated Windows 11 preview.",
      whyItMatters:
        "Expands addressable market by 300% for developer workspace tooling.",
      competitiveImplication:
        "Expect increased brand awareness in non-Mac developer communities.",
      recommendedAction:
        "Monitor cross-platform feature parity and community extension development.",
      impact: "medium",
      sourceUrl: "https://raycast.com",
      reviewed: true,
      detectedAt: new Date(Date.now() - 24 * 3600 * 1000),
    },
  ];

  for (const c of changesData) {
    await db.insert(schema.changes).values(c);
  }

  // 7. Strategic Macro Insights
  const insightsData = [
    {
      id: "insight-ai-bundling-trend",
      orgId: "default-org",
      category: "pricing",
      title:
        "Category Shift: AI features transitioning from paid add-ons to core bundle",
      summary:
        "Competitors Notion and Linear are removing per-seat AI surcharges to drive platform stickiness.",
      whatThisMeans:
        "Charging separate fees for generic AI summarization will face strong customer pushback.",
      recommendedAction:
        "Bundle core AI intelligence into Pro tier and reserve custom model fine-tuning for Enterprise.",
      confidence: 92,
      relatedCompetitorIds: ["comp-linear", "comp-notion"],
      createdAt: new Date(Date.now() - 4 * 3600 * 1000),
    },
    {
      id: "insight-enterprise-security",
      orgId: "default-org",
      category: "threat",
      title:
        "Competitors actively expanding enterprise security & compliance offerings",
      summary:
        "Linear and Raycast both introduced dedicated SOC2 and custom SAML SSO options in Q3.",
      whatThisMeans:
        "Security reviews will become standard evaluation criteria even for team-level tooling.",
      recommendedAction:
        "Publish Trust & Security page and automate enterprise questionnaire responses.",
      confidence: 88,
      relatedCompetitorIds: ["comp-linear", "comp-raycast"],
      createdAt: new Date(Date.now() - 12 * 3600 * 1000),
    },
  ];

  for (const ins of insightsData) {
    await db.insert(schema.insights).values(ins);
  }

  // 8. Alerts
  const alertsData = [
    {
      id: "alert-linear-pricing",
      orgId: "default-org",
      changeId: "change-linear-pricing-increase",
      competitorId: "comp-linear",
      title: "Linear introduced new Enterprise tier with 99.99% SLA",
      impact: "high",
      read: false,
      dismissed: false,
      sentEmail: true,
      createdAt: new Date(Date.now() - 2 * 3600 * 1000),
    },
    {
      id: "alert-notion-ai",
      orgId: "default-org",
      changeId: "change-notion-ai-bundle",
      competitorId: "comp-notion",
      title: "Notion bundled AI into Business tier for free",
      impact: "high",
      read: false,
      dismissed: false,
      sentEmail: true,
      createdAt: new Date(Date.now() - 6 * 3600 * 1000),
    },
  ];

  for (const a of alertsData) {
    await db.insert(schema.alerts).values(a);
  }

  // 9. Monitoring Jobs
  const jobsData = [
    {
      id: "job-linear",
      competitorId: "comp-linear",
      pagesMonitored: 2,
      lastScanAt: new Date(Date.now() - 2 * 3600 * 1000),
      nextScanAt: new Date(Date.now() + 22 * 3600 * 1000),
      status: "active",
    },
    {
      id: "job-notion",
      competitorId: "comp-notion",
      pagesMonitored: 1,
      lastScanAt: new Date(Date.now() - 6 * 3600 * 1000),
      nextScanAt: new Date(Date.now() + 18 * 3600 * 1000),
      status: "active",
    },
    {
      id: "job-raycast",
      competitorId: "comp-raycast",
      pagesMonitored: 1,
      lastScanAt: new Date(Date.now() - 1 * 3600 * 1000),
      nextScanAt: new Date(Date.now() + 1 * 3600 * 1000),
      status: "active",
    },
  ];

  for (const j of jobsData) {
    await db.insert(schema.monitoringJobs).values(j);
  }

  // 10. Reports
  await db.insert(schema.reports).values({
    id: "rep-weekly-2026-w35",
    orgId: "default-org",
    title: "Weekly Competitive Intelligence Brief — Week 35",
    period: "weekly",
    dateRangeLabel: "Aug 25 – Sep 1, 2026",
    competitorsCount: 3,
    changesCount: 13,
    highImpactCount: 3,
    executiveSummary:
      "Competitors are actively aggressive in pricing adjustments and bundling AI capabilities. Linear moved upmarket with dedicated Enterprise SLAs, while Notion made AI native across all Business seats.",
    sections: {
      biggestChanges: [
        "Linear added Enterprise tier with 99.99% uptime SLA and dedicated SAML SSO.",
        "Notion bundled AI into Business tier at no additional per-seat fee.",
        "Raycast opened waitlist for Windows platform launch.",
      ],
      pricingMovement:
        "AI per-seat fees are dropping rapidly; tier differentiation is shifting to compliance and enterprise security.",
      productMovement:
        "Platform convergence continues as launcher utilities expand to cross-platform operating systems.",
      positioningTrends:
        "Shift from 'all-in-one tool' to 'AI-augmented workflow operating system'.",
      winners: ["Linear (Enterprise positioning)", "Notion (AI value proposition)"],
      threats: ["Price pressure on standalone AI add-on pricing models"],
      recommendedActions: [
        "Equip sales team with updated Linear Enterprise battlecard.",
        "Review pricing page to bundle core AI capabilities into Pro tier.",
        "Publish dedicated Security & Compliance trust center.",
      ],
    },
    pdfStorageUrl: null,
    createdAt: new Date(),
  });

  console.log("✅ Database reset and seeded successfully with distinct before/after screenshots!");
}

export async function seedDatabase() {
  await resetAndSeedDatabase();
}

// If run directly from CLI
if (require.main === module || process.argv[1]?.includes("seed")) {
  resetAndSeedDatabase()
    .catch((e) => {
      console.error("❌ Seed error:", e);
      process.exit(1);
    })
    .then(() => process.exit(0));
}
