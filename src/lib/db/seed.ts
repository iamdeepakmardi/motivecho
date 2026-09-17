import "dotenv/config";
import { randomBytes } from "node:crypto";
import { db, schema } from "./index";
import { hashPassword } from "../auth/password";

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
    await db.delete(schema.globalChangeTimeline);
    await db.delete(schema.globalSnapshots);
    await db.delete(schema.globalDomains);
    await db.delete(schema.userNotificationSettings);
    await db.delete(schema.users);
    await db.delete(schema.organizations);
  } catch (err) {
    console.warn("Table cleanup notice (tables may be empty):", err);
  }

  console.log(
    "🌱 Setting up clean real environment for https://heirviewhq.com/...",
  );

  const seedPassword =
    process.env.SEED_ADMIN_PASSWORD ||
    (process.env.NODE_ENV === "production"
      ? randomBytes(16).toString("hex")
      : "Admin123!");
  const defaultPasswordHash = await hashPassword(seedPassword);

  // 1. Organization
  await db
    .insert(schema.organizations)
    .values({
      id: "default-org",
      name: "Personal Workspace",
      tier: "pro",
    })
    .onConflictDoNothing();

  // 2. Platform Admin Users
  await db
    .insert(schema.users)
    .values([
      {
        id: "user-1",
        orgId: "default-org",
        email: "deepak@iamdeepakmardi.xyz",
        name: "Deepak Mardi",
        passwordHash: defaultPasswordHash,
        emailVerified: true,
        role: "admin",
        status: "active",
      },
      {
        id: "user-superadmin-deepakmardi22",
        orgId: "default-org",
        email: "deepakmardi22@gmail.com",
        name: "Deepak Mardi (Superadmin)",
        passwordHash: defaultPasswordHash,
        emailVerified: true,
        role: "admin",
        status: "active",
      },
    ])
    .onConflictDoNothing();

  // 3. User Notification Preferences
  await db
    .insert(schema.userNotificationSettings)
    .values([
      {
        userId: "user-1",
        highImpactEmail: true,
        weeklyDigestEmail: true,
        competitorAddedEmail: false,
        slackWebhookUrl: null,
        discordWebhookUrl: null,
      },
      {
        userId: "user-superadmin-deepakmardi22",
        highImpactEmail: true,
        weeklyDigestEmail: true,
        competitorAddedEmail: false,
        slackWebhookUrl: null,
        discordWebhookUrl: null,
      },
    ])
    .onConflictDoNothing();

  // 4. Competitor: ONLY Auto WhatsApp (Heirview)
  const heirviewCompetitor = {
    id: "comp-heirview",
    orgId: "default-org",
    name: "Auto WhatsApp",
    domain: "heirviewhq.com",
    logoUrl: "https://heirviewhq.com/favicon.ico",
    industry: "AI & Automation",
    monitoringFrequency: "hourly",
    status: "active",
    riskScore: 40,
    changesCount: 0,
    highImpactChangesCount: 0,
    lastChangeAt: new Date(),
    currentHeadline: "Multi-tenant WhatsApp lead follow-up SaaS",
    currentPositioning:
      "Conversational AI agent & WhatsApp Cloud API automation",
    currentPricingSummary: "Analyzing live pricing tiers",
    featureCategories: [
      "AI Agent",
      "Google Sheets Sync",
      "Multi-Channel CRM",
      "Meta WhatsApp Cloud API",
    ],
  };

  await db.insert(schema.competitors).values(heirviewCompetitor);

  // 5. Competitor Page: Root homepage
  const heirviewPage = {
    id: "page-heirview-home",
    competitorId: "comp-heirview",
    pageType: "homepage",
    url: "https://heirviewhq.com",
    path: "/",
    status: "active",
    discoveredVia: "manual",
    lastScreenshotUrl: "",
    lastCrawledAt: new Date(),
  };

  await db.insert(schema.competitorPages).values(heirviewPage);

  // 6. Monitoring Job for heirviewhq.com
  await db.insert(schema.monitoringJobs).values({
    id: "job-heirview",
    competitorId: "comp-heirview",
    pagesMonitored: 1,
    lastScanAt: new Date(),
    nextScanAt: new Date(Date.now() + 3600 * 1000),
    status: "active",
  });

  // 7. Radar Vault Registry: ONLY heirviewhq.com
  await db.insert(schema.globalDomains).values({
    id: "gdom-heirview",
    domain: "heirviewhq.com",
    name: "Auto WhatsApp (Heirview)",
    industry: "AI & Automation",
    logoUrl: "https://heirviewhq.com/favicon.ico",
    isAdminTracked: true,
    trackingSince: new Date(),
    lastScannedAt: new Date(),
    totalChangesCount: 0,
    status: "active",
  });

  console.log(
    "✅ Database reset cleanly! Only real tracking for https://heirviewhq.com/ is active.",
  );
}

export async function seedDatabase() {
  await resetAndSeedDatabase();
}

if (require.main === module || process.argv[1]?.includes("seed")) {
  resetAndSeedDatabase()
    .catch((e) => {
      console.error("❌ Seed error:", e);
      process.exit(1);
    })
    .then(() => process.exit(0));
}
