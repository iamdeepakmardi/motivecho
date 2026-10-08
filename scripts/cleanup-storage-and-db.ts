import { prisma } from "../src/lib/prisma";
import { createClient } from "@supabase/supabase-js";
import * as dotenv from "dotenv";

dotenv.config();

interface CleanupStats {
  competitorsPreserved: number;
  trackedPagesPreserved: number;
  snapshotsRetained: number;
  snapshotsPruned: number;
  untrackedPagesPruned: number;
  crawlMetricsPruned: number;
  cronAuditsPruned: number;
  storageObjectsRetained: number;
  storageObjectsPruned: number;
  reclaimedStorageBytes: number;
}

export async function runCleanup(options: {
  execute?: boolean;
  snapshotsToKeepPerPage?: number;
}) {
  const isExecute = Boolean(options.execute);
  const keepPerTrackedPage = options.snapshotsToKeepPerPage ?? 2;

  console.log("================================================================================");
  console.log(`[Database & Supabase Storage Cleanup] Mode: ${isExecute ? "EXECUTE (LIVE DELETION)" : "DRY-RUN (SIMULATION)"}`);
  console.log(`Retention Policy: Preserve all competitors + keep latest ${keepPerTrackedPage} snapshots per tracked page`);
  console.log("================================================================================\n");

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const storageBucket = process.env.SUPABASE_STORAGE_BUCKET || "competitor-snapshots";

  if (!supabaseUrl || !supabaseKey) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment.");
  }

  const supabase = createClient(supabaseUrl, supabaseKey);

  // 1. Identify and verify competitors to preserve
  const allDomains = await prisma.domain.findMany({
    select: { id: true, canonicalDomain: true, name: true },
  });
  console.log(`1. Competitor Domains (100% PRESERVED): ${allDomains.length} domains`);
  allDomains.forEach((d) => console.log(`   - ${d.name} (${d.canonicalDomain})`));

  // 2. Identify tracked pages to preserve
  const trackedPages = await prisma.trackedPage.findMany({
    select: { pageId: true },
  });
  const trackedPageIds = Array.from(new Set(trackedPages.map((tp) => tp.pageId)));
  console.log(`\n2. Monitored Commercial Hub Pages (100% PRESERVED): ${trackedPageIds.length} tracked pages`);

  // 3. Determine which snapshots to keep vs prune using a single SQL window query
  const snapshotsToKeepIds = new Set<string>();
  const activeScreenshotPaths = new Set<string>();

  const retainedSnapshots = await prisma.$queryRaw<Array<{ id: string; screenshotUrl: string | null }>>`
    WITH RankedSnapshots AS (
      SELECT
        id,
        "screenshotUrl",
        ROW_NUMBER() OVER (PARTITION BY "pageId" ORDER BY "createdAt" DESC) as rank
      FROM "Snapshot"
      WHERE "pageId" = ANY(${trackedPageIds})
    )
    SELECT id, "screenshotUrl"
    FROM RankedSnapshots
    WHERE rank <= ${keepPerTrackedPage};
  `;

  for (const snap of retainedSnapshots) {
    snapshotsToKeepIds.add(snap.id);
    if (snap.screenshotUrl) {
      const match = snap.screenshotUrl.match(new RegExp(`/${storageBucket}/(.+)$`));
      if (match && match[1]) {
        activeScreenshotPaths.add(decodeURIComponent(match[1]));
      }
    }
  }

  const totalSnapshots = await prisma.snapshot.count();
  const snapshotsPrunedCount = totalSnapshots - snapshotsToKeepIds.size;

  console.log(`\n3. Snapshot Analysis:`);
  console.log(`   - Total snapshots currently: ${totalSnapshots}`);
  console.log(`   - Snapshots to KEEP (latest baseline per tracked page): ${snapshotsToKeepIds.size}`);
  console.log(`   - Snapshots to PRUNE: ${snapshotsPrunedCount}`);

  // 4. Untracked pages to prune (discovered sitemap URLs with no users tracking them)
  const untrackedPagesCount = await prisma.page.count({
    where: {
      id: { notIn: trackedPageIds },
    },
  });
  console.log(`\n4. Discovered Catalog Pages Analysis:`);
  console.log(`   - Untracked leaf / sitemap pages with zero subscribers: ${untrackedPagesCount}`);

  // 5. Crawl metrics and cron audits to prune
  const totalCrawlMetrics = await prisma.crawlMetric.count();
  const totalCronAudits = await prisma.cronRunAudit.count();
  console.log(`\n5. Telemetry & Log Tables:`);
  console.log(`   - CrawlMetric rows: ${totalCrawlMetrics}`);
  console.log(`   - CronRunAudit rows: ${totalCronAudits}`);

  // 6. Supabase Storage objects analysis
  const allObjects = await prisma.$queryRaw<Array<{ name: string; size: bigint }>>`
    SELECT name, (metadata->>'size')::bigint AS size
    FROM storage.objects
    WHERE bucket_id = ${storageBucket};
  `;

  let reclaimableBytes = 0;
  const storagePathsToDelete: string[] = [];

  for (const obj of allObjects) {
    if (!activeScreenshotPaths.has(obj.name)) {
      storagePathsToDelete.push(obj.name);
      reclaimableBytes += Number(obj.size || 0);
    }
  }

  const totalStorageMB = (allObjects.reduce((acc, o) => acc + Number(o.size || 0), 0) / (1024 * 1024)).toFixed(1);
  const reclaimableMB = (reclaimableBytes / (1024 * 1024)).toFixed(1);
  const reclaimableGB = (reclaimableBytes / (1024 * 1024 * 1024)).toFixed(2);

  console.log(`\n6. Supabase Storage Bucket ('${storageBucket}'):`);
  console.log(`   - Total files currently: ${allObjects.length} (${totalStorageMB} MB / ${(Number(totalStorageMB) / 1024).toFixed(2)} GB)`);
  console.log(`   - Files to KEEP (active screenshots): ${activeScreenshotPaths.size}`);
  console.log(`   - Files to DELETE (orphaned & stale screenshots): ${storagePathsToDelete.length}`);
  console.log(`   - Storage to be RECLAIMED: ${reclaimableMB} MB (~${reclaimableGB} GB)`);

  // EXECUTION PHASE
  if (isExecute) {
    console.log("\n--------------------------------------------------------------------------------");
    console.log("[EXECUTING LIVE CLEANUP]");
    console.log("--------------------------------------------------------------------------------");

    // A. Delete Supabase Storage objects in batches of 100
    if (storagePathsToDelete.length > 0) {
      console.log(`Deleting ${storagePathsToDelete.length} files from Supabase Storage...`);
      const batchSize = 100;
      for (let i = 0; i < storagePathsToDelete.length; i += batchSize) {
        const batch = storagePathsToDelete.slice(i, i + batchSize);
        const { error } = await supabase.storage.from(storageBucket).remove(batch);
        if (error) {
          console.error(`   Error deleting storage batch ${i}-${i + batch.length}:`, error.message);
        } else {
          process.stdout.write(`   Deleted ${Math.min(i + batchSize, storagePathsToDelete.length)} / ${storagePathsToDelete.length} files\r`);
        }
      }
      console.log(`\n   ✓ Supabase Storage cleanup complete! Reclaimed ~${reclaimableGB} GB.`);
    }

    // B. Prune historical snapshots
    if (snapshotsToKeepIds.size > 0 && snapshotsPrunedCount > 0) {
      console.log(`Pruning ${snapshotsPrunedCount} old snapshots from PostgreSQL...`);
      const keepArray = Array.from(snapshotsToKeepIds);
      const res = await prisma.snapshot.deleteMany({
        where: {
          id: { notIn: keepArray },
        },
      });
      console.log(`   ✓ Deleted ${res.count} historical snapshots.`);
    }

    // C. Prune untracked discovered pages
    if (untrackedPagesCount > 0) {
      console.log(`Pruning ${untrackedPagesCount} untracked discovered pages from PostgreSQL...`);
      const res = await prisma.page.deleteMany({
        where: {
          id: { notIn: trackedPageIds },
        },
      });
      console.log(`   ✓ Deleted ${res.count} untracked pages.`);
    }

    // D. Prune telemetry logs
    if (totalCrawlMetrics > 0) {
      console.log(`Pruning ${totalCrawlMetrics} CrawlMetric rows...`);
      const res = await prisma.crawlMetric.deleteMany({});
      console.log(`   ✓ Deleted ${res.count} CrawlMetric rows.`);
    }
    if (totalCronAudits > 0) {
      console.log(`Pruning ${totalCronAudits} CronRunAudit rows...`);
      const res = await prisma.cronRunAudit.deleteMany({});
      console.log(`   ✓ Deleted ${res.count} CronRunAudit rows.`);
    }

    // E. Run VACUUM ANALYZE to reclaim disk space in Postgres
    console.log("Running VACUUM ANALYZE to compact Postgres disk pages...");
    try {
      await prisma.$executeRawUnsafe("VACUUM (ANALYZE) \"Snapshot\";");
      await prisma.$executeRawUnsafe("VACUUM (ANALYZE) \"Page\";");
      await prisma.$executeRawUnsafe("VACUUM (ANALYZE) \"CrawlMetric\";");
      await prisma.$executeRawUnsafe("VACUUM (ANALYZE) \"CronRunAudit\";");
      console.log("   ✓ Postgres VACUUM completed.");
    } catch (vErr) {
      console.warn("   Notice running VACUUM:", vErr);
    }

    console.log("\n================================================================================");
    console.log(`[Cleanup Finished Successfully] All competitors and active baselines preserved!`);
    console.log("================================================================================\n");
  } else {
    console.log("\n--------------------------------------------------------------------------------");
    console.log("[Dry-Run Complete] No data was deleted. Run with --execute to perform live cleanup.");
    console.log("--------------------------------------------------------------------------------\n");
  }
}

if (process.argv[1]?.endsWith("cleanup-storage-and-db.ts")) {
  const isExecute = process.argv.includes("--execute");
  const keepArg = process.argv.find((a) => a.startsWith("--keep="));
  const keepCount = keepArg ? parseInt(keepArg.split("=")[1], 10) : 2;

  runCleanup({ execute: isExecute, snapshotsToKeepPerPage: keepCount })
    .catch((err) => {
      console.error("Cleanup error:", err);
      process.exit(1);
    })
    .finally(() => prisma.$disconnect());
}
