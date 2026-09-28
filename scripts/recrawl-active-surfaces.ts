import { prisma } from "../src/lib/prisma";
import { triggerWorkerCrawl } from "../src/lib/services/pages";
import { canonicalizeDomain } from "../src/lib/utils/canonicalize";

/**
 * Recrawl and Backfill Active Surfaces
 *
 * Scans active monitored surfaces (isDiscovered: false) and triggers an immediate
 * headless browser crawl via the Cloudflare Crawler Worker for surfaces that:
 * 1. Have 0 snapshots in the Vault, OR
 * 2. Have a latest snapshot with a null screenshotUrl (e.g. from prior network/storage failure).
 *
 * Usage:
 *   npx tsx scripts/recrawl-active-surfaces.ts [domain]
 * Example:
 *   npx tsx scripts/recrawl-active-surfaces.ts linear.app
 *   npx tsx scripts/recrawl-active-surfaces.ts --all
 */
async function main() {
  const targetArg = process.argv[2];
  const isAll = targetArg === "--all" || !targetArg;
  const canonicalFilter = isAll ? undefined : canonicalizeDomain(targetArg);

  console.log(`\n======================================================`);
  console.log(
    `[Recrawl & Screenshot Backfill] Target: ${isAll ? "ALL ACTIVE DOMAINS" : canonicalFilter}`,
  );
  console.log(`======================================================\n`);

  const domains = await prisma.domain.findMany({
    where: {
      crawlStatus: { not: "paused" },
      ...(canonicalFilter ? { canonicalDomain: canonicalFilter } : {}),
    },
    include: {
      pages: {
        where: { isDiscovered: false },
        include: {
          snapshots: {
            take: 1,
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              sha256Hash: true,
              extractedText: true,
              screenshotUrl: true,
              createdAt: true,
            },
          },
        },
      },
    },
  });

  if (domains.length === 0) {
    console.log(`No active domains found matching filter.`);
    return;
  }

  let totalTriggered = 0;
  let totalUpToDate = 0;

  for (const domain of domains) {
    console.log(
      `\nChecking Domain: ${domain.name} (${domain.canonicalDomain}) — ${domain.pages.length} active surfaces`,
    );

    for (const page of domain.pages) {
      const latestSnapshot = page.snapshots[0];
      const hasValidScreenshot = Boolean(latestSnapshot?.screenshotUrl);

      if (!latestSnapshot) {
        console.log(
          `  [MISSING BASELINE] ${page.url} (${page.pageType}) — 0 snapshots. Triggering crawl...`,
        );
      } else if (!hasValidScreenshot) {
        console.log(
          `  [MISSING SCREENSHOT] ${page.url} (${page.pageType}) — snapshot ${latestSnapshot.id} has null screenshot. Triggering fresh crawl...`,
        );
      } else {
        console.log(
          `  [OK] ${page.url} (${page.pageType}) — Screenshot present: ${latestSnapshot.screenshotUrl.slice(0, 50)}...`,
        );
        totalUpToDate++;
        continue;
      }

      await triggerWorkerCrawl({
        domainId: domain.id,
        canonicalDomain: domain.canonicalDomain,
        domainName: domain.name,
        pageId: page.id,
        url: page.url,
        pageType: page.pageType,
        previousHash: hasValidScreenshot
          ? latestSnapshot?.sha256Hash || null
          : null,
        previousText: hasValidScreenshot
          ? latestSnapshot?.extractedText || null
          : null,
        previousScreenshotUrl: latestSnapshot?.screenshotUrl || null,
        delaySeconds: totalTriggered * 25,
      });

      totalTriggered++;
      // Rate-limit outbound dispatch slightly to be courteous to crawler worker
      await new Promise((r) => setTimeout(r, 250));
    }
  }

  console.log(`\n======================================================`);
  console.log(`[Summary]`);
  console.log(`  - Surfaces up-to-date with screenshots: ${totalUpToDate}`);
  console.log(`  - Fresh crawls dispatched to Worker:   ${totalTriggered}`);
  console.log(`======================================================\n`);
}

main()
  .catch((err) => {
    console.error("[Fatal Backfill Error]:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
