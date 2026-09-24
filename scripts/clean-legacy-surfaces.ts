import { prisma } from "../src/lib/prisma";
import { canonicalizeDomain } from "../src/lib/utils/canonicalize";
import { inferPageCategory, isUsefulRoute } from "../src/lib/services/sitemap";

async function main() {
  console.log("\n=======================================================");
  console.log("[Clean Legacy Surfaces Audit & Migration]");
  console.log("=======================================================\n");

  const allDomains = await prisma.domain.findMany({
    include: {
      pages: {
        include: {
          _count: { select: { snapshots: true, changes: true } },
        },
      },
    },
  });

  console.log(`Found ${allDomains.length} domains in database.`);

  for (const domain of allDomains) {
    console.log(`\n--- Inspecting domain: ${domain.canonicalDomain} (${domain.pages.length} total pages) ---`);

    const activePages = domain.pages.filter((p) => !p.isDiscovered);
    console.log(`  Active pages count: ${activePages.length}`);

    for (const page of activePages) {
      const parsed = new URL(page.url);
      const path = parsed.pathname.replace(/\/$/, "") || "/";
      const cat = inferPageCategory(path);
      const useful = isUsefulRoute(path);

      // Check if this page should be demoted from active tracking (leaf changelog, docs, non-hub)
      const isLeafChangelog = cat.pageType === "changelog_leaf" || (/^\/releases\/.+/i.test(path) && path !== "/releases");
      const isDocsPage = !useful || path.startsWith("/docs");
      const isUnrecommendedLeaf = !cat.isRecommended && (cat.pageType === "changelog_leaf" || cat.pageType === "content");

      if (isLeafChangelog || isDocsPage || isUnrecommendedLeaf) {
        console.log(`  -> Demoting legacy active page to Vault catalog: ${page.url}`);
        console.log(`     Reason: isLeafChangelog=${isLeafChangelog}, isDocsPage=${isDocsPage}, inferredPageType=${cat.pageType}, snapshots=${page._count.snapshots}`);

        await prisma.page.update({
          where: { id: page.id },
          data: {
            isDiscovered: true,
            pageType: isDocsPage ? "content" : cat.pageType,
            crawlFrequency: 1440,
            lastCrawlStatus: "idle",
          },
        });
      } else {
        // Ensure commercial hubs have proper pageType
        if (page.pageType !== cat.pageType && (cat.pageType === "pricing" || cat.pageType === "changelog_hub" || cat.pageType === "homepage")) {
          console.log(`  -> Normalizing hub pageType for ${page.url}: ${page.pageType} -> ${cat.pageType}`);
          await prisma.page.update({
            where: { id: page.id },
            data: {
              pageType: cat.pageType === "changelog_hub" ? "changelog" : cat.pageType,
            },
          });
        }
      }
    }
  }

  // Summary of updated active pages
  console.log("\n================ Post-Migration Active Pages Summary ================");
  const postActivePages = await prisma.page.findMany({
    where: { isDiscovered: false },
    include: {
      domain: { select: { canonicalDomain: true } },
      _count: { select: { snapshots: true, changes: true } },
    },
    orderBy: [{ domain: { canonicalDomain: "asc" } }, { url: "asc" }],
  });

  console.log(`Total active monitored pages across all domains: ${postActivePages.length}`);
  for (const p of postActivePages) {
    console.log(`  - [${p.domain.canonicalDomain}] ${p.url} (${p.pageType}) | Freq: ${p.crawlFrequency}m | Snapshots: ${p._count.snapshots}`);
  }
  console.log("====================================================================\n");
}

main()
  .catch((err) => {
    console.error("[Fatal Migration Error]:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
