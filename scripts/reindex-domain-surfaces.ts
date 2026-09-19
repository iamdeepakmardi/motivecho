import { prisma } from "../src/lib/prisma";
import { syncDomainSitemap } from "../src/lib/services/sitemap";
import { canonicalizeDomain } from "../src/lib/services/canonicalize";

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

  const activePages = domain.pages.filter((p) => !p.isDiscovered);
  const catalogPages = domain.pages.filter((p) => p.isDiscovered);
  console.log(`  - Active monitored surfaces: ${activePages.length}`);
  console.log(`  - Radar Vault catalog surfaces: ${catalogPages.length}`);

  // Purge legacy uncurated rows that have 0 snapshots and are unmonitored (isDiscovered: true)
  // Especially any legacy docs or non-useful routes that were ingested under old crawler rules
  const uncuratedDeletable = catalogPages.filter((p) => p._count.snapshots === 0);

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
