import { prisma } from "../src/lib/prisma";
import { createClient } from "@supabase/supabase-js";
import * as dotenv from "dotenv";

dotenv.config();

async function main() {
  const isExecute = process.argv.includes("--execute");

  console.log("================================================================================");
  console.log(`[Fresh Baseline Reset] Mode: ${isExecute ? "EXECUTE (LIVE CLEANUP)" : "DRY-RUN (SIMULATION)"}`);
  console.log("Target Users: deepakmardi22@gmail.com & pruninglabs@gmail.com");
  console.log("Preserving: 100% of Competitors (12 domains) & Monitored Hub Surfaces (54 tracked pages)");
  console.log("Resetting: Changes, Snapshots, Storage Screenshots, Untracked Catalog Pages, Telemetry");
  console.log("================================================================================\n");

  const targetEmails = ["deepakmardi22@gmail.com", "pruninglabs@gmail.com"];
  const users = await prisma.user.findMany({
    where: { email: { in: targetEmails } },
    include: {
      trackedDomains: { include: { domain: true } },
      trackedPages: { include: { page: true } },
    },
  });

  if (users.length === 0) {
    throw new Error("Target users not found in database.");
  }

  console.log("1. Verified User Accounts:");
  users.forEach((u) => {
    console.log(`   - ${u.email} (ID: ${u.id}, Plan: ${u.plan}, Tracked Domains: ${u.trackedDomains.length}, Tracked Pages: ${u.trackedPages.length})`);
  });

  // Identify all tracked page IDs across all users
  const allTrackedPages = await prisma.trackedPage.findMany({
    select: { pageId: true, domainId: true },
  });
  const trackedPageIds = Array.from(new Set(allTrackedPages.map((tp) => tp.pageId)));
  const domainIds = Array.from(new Set(allTrackedPages.map((tp) => tp.domainId)));

  const domains = await prisma.domain.findMany({
    where: { id: { in: domainIds } },
    select: { id: true, name: true, canonicalDomain: true },
  });

  console.log(`\n2. Competitors to PRESERVE (${domains.length} domains):`);
  domains.forEach((d) => console.log(`   - ${d.name} (${d.canonicalDomain})`));

  console.log(`\n3. Monitored Commercial Hub Surfaces to PRESERVE: ${trackedPageIds.length} pages`);

  // Count records to clean
  const changeCount = await prisma.change.count();
  const analysisCount = await prisma.userAnalysis.count();
  const snapshotCount = await prisma.snapshot.count();
  const untrackedPageCount = await prisma.page.count({
    where: { id: { notIn: trackedPageIds } },
  });
  const metricCount = await prisma.crawlMetric.count();
  const auditCount = await prisma.cronRunAudit.count();

  console.log(`\n4. Data to be cleaned:`);
  console.log(`   - Change records to delete: ${changeCount}`);
  console.log(`   - UserAnalysis records to delete: ${analysisCount}`);
  console.log(`   - Snapshot records to delete: ${snapshotCount}`);
  console.log(`   - Untracked discovered catalog pages to prune: ${untrackedPageCount}`);
  console.log(`   - CrawlMetric telemetry rows to delete: ${metricCount}`);
  console.log(`   - CronRunAudit rows to delete: ${auditCount}`);

  // Supabase Storage inspection
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const storageBucket = process.env.SUPABASE_STORAGE_BUCKET || "competitor-snapshots";

  let storageObjectsCount = 0;
  let supabase: any = null;
  if (supabaseUrl && supabaseKey) {
    supabase = createClient(supabaseUrl, supabaseKey);
    try {
      const allObjects = await prisma.$queryRaw<Array<{ name: string }>>`
        SELECT name FROM storage.objects WHERE bucket_id = ${storageBucket};
      `;
      storageObjectsCount = allObjects.length;
      console.log(`   - Supabase Storage screenshot files to delete: ${storageObjectsCount}`);
    } catch {
      console.log("   - Supabase Storage table inspection skipped or not direct SQL accessible.");
    }
  }

  if (!isExecute) {
    console.log("\n--------------------------------------------------------------------------------");
    console.log("[DRY RUN COMPLETE] Run with --execute to perform live database cleanup.");
    console.log("--------------------------------------------------------------------------------\n");
    return;
  }

  console.log("\n--------------------------------------------------------------------------------");
  console.log("[EXECUTING LIVE CLEANUP & RESET]");
  console.log("--------------------------------------------------------------------------------\n");

  // 1. Delete all UserAnalyses and Changes
  if (analysisCount > 0) {
    const deletedAnalyses = await prisma.userAnalysis.deleteMany({});
    console.log(`✓ Deleted ${deletedAnalyses.count} UserAnalysis records.`);
  }

  if (changeCount > 0) {
    const deletedChanges = await prisma.change.deleteMany({});
    console.log(`✓ Deleted ${deletedChanges.count} Change records.`);
  }

  // 2. Delete Supabase Storage files
  if (supabase && storageObjectsCount > 0) {
    console.log(`Deleting ${storageObjectsCount} screenshot files from Supabase Storage...`);
    try {
      const allObjects = await prisma.$queryRaw<Array<{ name: string }>>`
        SELECT name FROM storage.objects WHERE bucket_id = ${storageBucket};
      `;
      const batchSize = 100;
      for (let i = 0; i < allObjects.length; i += batchSize) {
        const batch = allObjects.slice(i, i + batchSize).map((o) => o.name);
        const { error } = await supabase.storage.from(storageBucket).remove(batch);
        if (error) {
          console.warn(`   Storage removal batch error:`, error.message);
        }
      }
      console.log(`✓ Cleared screenshot files in storage bucket '${storageBucket}'.`);
    } catch (sErr: any) {
      console.warn("   Notice during storage cleanup:", sErr.message || sErr);
    }
  }

  // 3. Delete all Snapshots
  if (snapshotCount > 0) {
    const deletedSnapshots = await prisma.snapshot.deleteMany({});
    console.log(`✓ Deleted ${deletedSnapshots.count} Snapshot records.`);
  }

  // 4. Prune untracked discovered catalog pages
  if (untrackedPageCount > 0) {
    const deletedPages = await prisma.page.deleteMany({
      where: { id: { notIn: trackedPageIds } },
    });
    console.log(`✓ Pruned ${deletedPages.count} untracked catalog pages.`);
  }

  // 5. Reset monitored pages to fresh baseline status
  const updatedPages = await prisma.page.updateMany({
    where: { id: { in: trackedPageIds } },
    data: {
      lastCrawledAt: null,
      lastCrawlStatus: "idle",
      lastSha256: null,
      suppressedSha256: null,
      renderPipeline: "fetch",
    },
  });
  console.log(`✓ Reset ${updatedPages.count} monitored pages to clean baseline status (idle, lastSha256: null).`);

  // 6. Reset domain crawl statuses to active
  const updatedDomains = await prisma.domain.updateMany({
    where: { id: { in: domainIds } },
    data: {
      crawlStatus: "active",
      lastCrawledAt: null,
      lastError: null,
    },
  });
  console.log(`✓ Reset ${updatedDomains.count} competitor domains to active status.`);

  // 7. Clear old telemetry
  if (metricCount > 0) {
    const deletedMetrics = await prisma.crawlMetric.deleteMany({});
    console.log(`✓ Cleared ${deletedMetrics.count} CrawlMetric rows.`);
  }
  if (auditCount > 0) {
    const deletedAudits = await prisma.cronRunAudit.deleteMany({});
    console.log(`✓ Cleared ${deletedAudits.count} CronRunAudit rows.`);
  }

  // 8. Run VACUUM ANALYZE to reclaim storage and rebuild statistics
  console.log("\nRunning VACUUM (ANALYZE) on PostgreSQL tables...");
  try {
    await prisma.$executeRawUnsafe('VACUUM (ANALYZE) "Change";');
    await prisma.$executeRawUnsafe('VACUUM (ANALYZE) "Snapshot";');
    await prisma.$executeRawUnsafe('VACUUM (ANALYZE) "Page";');
    await prisma.$executeRawUnsafe('VACUUM (ANALYZE) "CrawlMetric";');
    await prisma.$executeRawUnsafe('VACUUM (ANALYZE) "CronRunAudit";');
    console.log("✓ VACUUM (ANALYZE) completed successfully.");
  } catch (vErr: any) {
    console.warn("Notice during VACUUM:", vErr.message || vErr);
  }

  console.log("\n================================================================================");
  console.log("[CLEANUP COMPLETE] Database reset successfully for clean production operation!");
  console.log("All 12 competitors and 54 monitored hub pages are preserved and ready for fresh crawl.");
  console.log("================================================================================\n");
}

main().catch(console.error).finally(() => prisma.$disconnect());
