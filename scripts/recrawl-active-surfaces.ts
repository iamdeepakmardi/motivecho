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

  const HUB_PAGE_TYPES = new Set([
    "pricing",
    "changelog_hub",
    "changelog",
    "homepage",
    "custom",
  ]);

  interface PendingSurface {
    domainId: string;
    canonicalDomain: string;
    domainName: string;
    pageId: string;
    url: string;
    pageType: string;
    latestSnapshot: any;
    hasValidScreenshot: boolean;
  }

  const pendingSurfaces: PendingSurface[] = [];
  let totalUpToDate = 0;

  for (const domain of domains) {
    for (const page of domain.pages) {
      const latestSnapshot = page.snapshots[0];
      const hasValidScreenshot = Boolean(latestSnapshot?.screenshotUrl);

      if (hasValidScreenshot) {
        totalUpToDate++;
        continue;
      }

      pendingSurfaces.push({
        domainId: domain.id,
        canonicalDomain: domain.canonicalDomain,
        domainName: domain.name,
        pageId: page.id,
        url: page.url,
        pageType: page.pageType,
        latestSnapshot,
        hasValidScreenshot,
      });
    }
  }

  // Priority sorting: High-intent hubs first, then secondary surfaces
  pendingSurfaces.sort((a, b) => {
    const aHub = HUB_PAGE_TYPES.has(a.pageType);
    const bHub = HUB_PAGE_TYPES.has(b.pageType);
    if (aHub && !bHub) return -1;
    if (!aHub && bHub) return 1;
    return a.canonicalDomain.localeCompare(b.canonicalDomain);
  });

  console.log(`[Queue Planning] Found ${pendingSurfaces.length} surfaces awaiting baseline screenshots.`);
  console.log(`[Queue Planning] ${totalUpToDate} surfaces already have valid screenshots.\n`);

  let totalTriggered = 0;

  for (const surface of pendingSurfaces) {
    const isHub = HUB_PAGE_TYPES.has(surface.pageType);
    const delay = totalTriggered * 25;
    const minutes = (delay / 60).toFixed(1);

    console.log(
      `[Dispatch ${totalTriggered + 1}/${pendingSurfaces.length}] [${isHub ? "HUB" : "SEC"}] ${surface.canonicalDomain} ${surface.url} (${surface.pageType}) — delay: ${delay}s (~${minutes}m)`,
    );

    const res = await triggerWorkerCrawl({
      domainId: surface.domainId,
      canonicalDomain: surface.canonicalDomain,
      domainName: surface.domainName,
      pageId: surface.pageId,
      url: surface.url,
      pageType: surface.pageType,
      previousHash: null,
      previousText: null,
      previousScreenshotUrl: null,
      delaySeconds: delay,
    });

    if (!res.success) {
      console.warn(`  ↳ Dispatch warning: ${res.error}`);
    }

    totalTriggered++;
    // Rate-limit outbound dispatch slightly to be courteous to crawler worker
    await new Promise((r) => setTimeout(r, 200));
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
