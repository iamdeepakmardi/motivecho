import { prisma } from "../src/lib/prisma";
import { computeFilteredDiff } from "../src/lib/utils/diff-filter";

interface CategoryCount {
  [category: string]: number;
}

async function main() {
  const targetEmail = process.argv[2] || "deepakmardi22@gmail.com";
  console.log("================================================================================");
  console.log(`[Competitor Diff Noise & Churn Audit] Target User: ${targetEmail}`);
  console.log("================================================================================\n");

  const user = await prisma.user.findUnique({
    where: { email: targetEmail },
    include: {
      trackedDomains: {
        include: {
          domain: {
            include: {
              _count: {
                select: { changes: true, pages: true },
              },
            },
          },
        },
      },
    },
  });

  if (!user) {
    console.error(`User with email "${targetEmail}" was not found in the database.`);
    process.exit(1);
  }

  const sortedDomains = user.trackedDomains
    .map((td) => ({
      name: td.domain.name,
      domain: td.domain.canonicalDomain,
      domainId: td.domain.id,
      changesCount: td.domain._count.changes,
      pagesCount: td.domain._count.pages,
    }))
    .sort((a, b) => b.changesCount - a.changesCount);

  console.log("Tracked Competitors by Recorded Diffs/Changes:");
  sortedDomains.forEach((d, idx) => {
    console.log(
      `  #${idx + 1} ${d.name.padEnd(16)} (${d.domain.padEnd(20)}) -> ${d.changesCount.toString().padStart(4)} changes, ${d.pagesCount.toString().padStart(4)} pages`,
    );
  });

  const topCompetitor = sortedDomains[0];
  if (!topCompetitor || topCompetitor.changesCount === 0) {
    console.log("\nNo competitors found or no recorded changes to analyze.");
    return;
  }

  console.log(
    `\nDeep-Diving Top Competitor with Most Churn: ${topCompetitor.name} (${topCompetitor.domain}) - ${topCompetitor.changesCount} recorded diffs\n`,
  );

  const changes = await prisma.change.findMany({
    where: { domainId: topCompetitor.domainId },
    orderBy: { detectedAt: "desc" },
    take: 50,
    include: {
      page: { select: { url: true, pageType: true } },
      previousSnapshot: { select: { extractedText: true } },
      currentSnapshot: { select: { extractedText: true } },
    },
  });

  console.log(`Analyzing last ${changes.length} recorded diffs for ${topCompetitor.domain}...\n`);

  const noiseBreakdown: CategoryCount = {
    "SVG Vector / Logo Wall Leak": 0,
    "CSS Stylesheet / Tailwind Leak": 0,
    "HTML Tag Mutilation / Unclosed Cut": 0,
    "Nav Link / A/B Test Flapping": 0,
    "Vanity Metric / Number Counter": 0,
    "Cookie / Consent Banner": 0,
    "Dynamic Update Slogan / Adjective": 0,
    "Legitimate / Semantic Change": 0,
  };

  let filterSuppressedCount = 0;

  changes.forEach((c, i) => {
    const added = (c.addedLines as string[]) || [];
    const removed = (c.removedLines as string[]) || [];
    const combined = added.join("\n") + "\n" + removed.join("\n");

    let noiseType = "Legitimate / Semantic Change";

    if (combined.includes("<path") || combined.includes("<svg") || combined.includes("d=\"M") || /\bd=["']M/i.test(combined)) {
      noiseType = "SVG Vector / Logo Wall Leak";
    } else if (
      combined.includes("--tw-") ||
      combined.includes("--fontFamily") ||
      combined.includes("--viewport-padding") ||
      combined.includes("tailwindcss") ||
      combined.includes("ProductIcon--") ||
      combined.includes("@layer") ||
      /[:.#][\w-]+\s*\{/.test(combined)
    ) {
      noiseType = "CSS Stylesheet / Tailwind Leak";
    } else if (
      combined.includes("RefreshedNavItem") ||
      (combined.includes("/blog") && combined.includes("stripe.dev"))
    ) {
      noiseType = "Nav Link / A/B Test Flapping";
    } else if (
      combined.startsWith("<a ") ||
      combined.startsWith("<div ") ||
      combined.startsWith("<span ") ||
      /^<[a-z0-9_-]+/i.test(combined)
    ) {
      noiseType = "HTML Tag Mutilation / Unclosed Cut";
    } else if (
      combined.includes("cookie") ||
      combined.includes("Cookie") ||
      combined.includes("consent")
    ) {
      noiseType = "Cookie / Consent Banner";
    } else if (
      /\b\d+\s+(?:show-stopping|spectacular|mind-blowing|earth-shattering|game-changing|jaw-dropping|awe-inspiring|groundbreaking)\s+updates\b/i.test(
        combined,
      )
    ) {
      noiseType = "Dynamic Update Slogan / Adjective";
    } else if (/\b(\d[\d,.]*[KMBkm]?)\s*(users?|teams?|companies|customers)/i.test(combined)) {
      noiseType = "Vanity Metric / Number Counter";
    }

    noiseBreakdown[noiseType] = (noiseBreakdown[noiseType] || 0) + 1;

    // Simulate re-evaluating through enhanced diff filter if snapshots exist
    if (c.previousSnapshot?.extractedText && c.currentSnapshot?.extractedText) {
      const reevaluated = computeFilteredDiff(
        c.previousSnapshot.extractedText,
        c.currentSnapshot.extractedText,
      );
      if (!reevaluated.hasMeaningfulChange) {
        filterSuppressedCount++;
      }
    }

    if (i < 5) {
      console.log(`[Sample Diff #${i + 1}] ID: ${c.id}`);
      console.log(`  URL: ${c.page.url} (${c.page.pageType})`);
      console.log(`  Classification: [${noiseType}]`);
      console.log(`  Title: "${c.title}"`);
      console.log(`  Added Sample:   ${JSON.stringify(added.slice(0, 2))}`);
      console.log(`  Removed Sample: ${JSON.stringify(removed.slice(0, 2))}\n`);
    }
  });

  console.log("--------------------------------------------------------------------------------");
  console.log("Noise Classification Breakdown (Last 50 changes):");
  console.log("--------------------------------------------------------------------------------");
  for (const [category, count] of Object.entries(noiseBreakdown)) {
    const pct = ((count / changes.length) * 100).toFixed(1);
    console.log(`  ${category.padEnd(40)}: ${count.toString().padStart(3)} (${pct.padStart(5)}%)`);
  }

  const badDiffCount = changes.length - (noiseBreakdown["Legitimate / Semantic Change"] || 0);
  const badDiffPct = ((badDiffCount / changes.length) * 100).toFixed(1);
  console.log("--------------------------------------------------------------------------------");
  console.log(`Total Noise / Bad Diffs: ${badDiffCount} / ${changes.length} (${badDiffPct}%)`);
  console.log("================================================================================\n");
}

main()
  .catch((err) => {
    console.error("Audit failed:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
