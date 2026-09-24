import { prisma } from "../src/lib/prisma";
import { syncDomainSitemap, inferPageCategory, isUsefulRoute } from "../src/lib/services/sitemap";
import { canonicalizeDomain } from "../src/lib/utils/canonicalize";

async function main() {
  const targetInput = process.argv[2] || "linear.app";
  const canonical = canonicalizeDomain(targetInput);

  console.log(`\n========================================`);
  console.log(`[Re-index Surfaces] Target: ${canonical}`);
  console.log(`========================================\n`);

  const domain = await prisma.domain.findUnique({
    where: { canonicalDomain: canonical },
    include: {
      pages: {
        include: {
          _count: {
            select: { snapshots: true },
          },
        },
      },
    },
  });

  if (!domain) {
    console.error(`[Error] Domain "${canonical}" not found in database.`);
    process.exit(1);
  }

  console.log(`[Domain Found] ID: ${domain.id}, Name: ${domain.name}`);
  console.log(`Total existing pages in DB: ${domain.pages.length}`);

  // Audit active monitored pages: demote unrecommended leaves / docs
  for (const page of domain.pages) {
    if (!page.isDiscovered) {
      const parsed = new URL(page.url);
      const path = parsed.pathname.replace(/\/$/, "") || "/";
      const cat = inferPageCategory(path);
      const useful = isUsefulRoute(path);

      const isLeafChangelog = cat.pageType === "changelog_leaf" || (/^\/releases\/.+/i.test(path) && path !== "/releases");
      const isDocsPage = !useful || path.startsWith("/docs");
      const isUnrecommendedLeaf = !cat.isRecommended && (cat.pageType === "changelog_leaf" || cat.pageType === "content");

      if (isLeafChangelog || isDocsPage || isUnrecommendedLeaf) {
        console.log(`  -> Demoting active leaf/docs page to Vault catalog: ${page.url}`);
        await prisma.page.update({
          where: { id: page.id },
          data: {
            isDiscovered: true,
            pageType: isDocsPage ? "content" : cat.pageType,
            crawlFrequency: 1440,
          },
        });
      }
    }
  }

  // Refetch pages after audit
  const freshPages = await prisma.page.findMany({
    where: { domainId: domain.id },
    include: {
      _count: {
        select: { snapshots: true },
      },
    },
  });

  const activePages = freshPages.filter((p) => !p.isDiscovered);
  const catalogPages = freshPages.filter((p) => p.isDiscovered);
  console.log(`  - Active monitored surfaces: ${activePages.length}`);
  console.log(`  - Radar Vault catalog surfaces: ${catalogPages.length}`);

  // Purge legacy uncurated rows that have 0 snapshots and are unmonitored (isDiscovered: true)
  const uncuratedDeletable = catalogPages.filter((p) => p._count.snapshots === 0 && !isUsefulRoute(new URL(p.url).pathname));

  if (uncuratedDeletable.length > 0) {
    console.log(`\nPruning ${uncuratedDeletable.length} uncurated 0-snapshot catalog pages before clean sitemap sync...`);
    const deleteResult = await prisma.page.deleteMany({
      where: {
        id: { in: uncuratedDeletable.map((p) => p.id) },
      },
    });
    console.log(`✓ Deleted ${deleteResult.count} uncurated catalog pages.`);
  }

  // Trigger clean sitemap sync
  console.log(`\nRunning syncDomainSitemap for domain ${domain.canonicalDomain}...`);
  const syncResult = await syncDomainSitemap(domain.id);

  console.log(`\n================ Sync Results ================`);
  console.log(`New surfaces added to Vault catalog: ${syncResult.newPagesCount}`);
  if (syncResult.newPages.length > 0) {
    console.log(`Sample added surfaces:`);
    syncResult.newPages.slice(0, 10).forEach((url) => console.log(`  + ${url}`));
    if (syncResult.newPages.length > 10) {
      console.log(`  ... and ${syncResult.newPages.length - 10} more`);
    }
  }

  // Final count check
  const updatedPages = await prisma.page.findMany({
    where: { domainId: domain.id },
    select: { id: true, isDiscovered: true, pageType: true },
  });

  const updatedActive = updatedPages.filter((p) => !p.isDiscovered);
  const updatedCatalog = updatedPages.filter((p) => p.isDiscovered);

  console.log(`\nFinal State:`);
  console.log(`  - Active monitored surfaces: ${updatedActive.length} (Max 10 per competitor)`);
  console.log(`  - Radar Vault catalog: ${updatedCatalog.length} surfaces`);
  console.log(`================================================\n`);
}

main()
  .catch((err) => {
    console.error("[Fatal Re-index Error]:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
