import { prisma } from "../src/lib/prisma";
import { computeFilteredDiff, isVolatileLine } from "../src/lib/utils/diff-filter";

async function main() {
  const isExecute = process.argv.includes("--execute");
  const targetEmail = process.argv.find((arg) => arg.includes("@")) || null;

  console.log("================================================================================");
  console.log(`[Noise Change Cleanup] Mode: ${isExecute ? "EXECUTE (LIVE DELETION)" : "DRY-RUN (SIMULATION)"}`);
  if (targetEmail) {
    console.log(`Targeting User: ${targetEmail}`);
  } else {
    console.log("Targeting: ALL users and competitors");
  }
  console.log("================================================================================\n");

  let domainIds: string[] | undefined = undefined;

  if (targetEmail) {
    const user = await prisma.user.findUnique({
      where: { email: targetEmail },
      include: { trackedDomains: { select: { domainId: true } } },
    });
    if (!user) {
      console.error(`User with email "${targetEmail}" was not found.`);
      process.exit(1);
    }
    domainIds = user.trackedDomains.map((td) => td.domainId);
  }

  const changes = await prisma.change.findMany({
    where: domainIds ? { domainId: { in: domainIds } } : undefined,
    include: {
      domain: { select: { canonicalDomain: true, name: true } },
      page: { select: { url: true, pageType: true } },
      previousSnapshot: { select: { extractedText: true } },
      currentSnapshot: { select: { extractedText: true } },
    },
    orderBy: { detectedAt: "desc" },
  });

  console.log(`Found ${changes.length} total recorded changes to audit.\n`);

  const noiseChangeIds: string[] = [];
  const legitimateChangeIds: string[] = [];

  for (const c of changes) {
    const added = (c.addedLines as string[]) || [];
    const removed = (c.removedLines as string[]) || [];

    let isNoise = false;
    let reason = "";

    // 1. Re-evaluate against the raw snapshots using enhanced computeFilteredDiff
    if (c.previousSnapshot?.extractedText && c.currentSnapshot?.extractedText) {
      const reevaluated = computeFilteredDiff(
        c.previousSnapshot.extractedText,
        c.currentSnapshot.extractedText,
      );
      if (!reevaluated.hasMeaningfulChange) {
        isNoise = true;
        reason = reevaluated.suppressionReason || "Suppressed by updated diff filter";
      }
    }

    // 2. Direct inspection of added/removed lines
    if (!isNoise) {
      const nonVolatileAdded = added.filter((l) => !isVolatileLine(l));
      const nonVolatileRemoved = removed.filter((l) => !isVolatileLine(l));

      if (nonVolatileAdded.length === 0 && nonVolatileRemoved.length === 0) {
        isNoise = true;
        reason = "All added/removed lines classified as volatile/noise";
      }
    }

    if (isNoise) {
      noiseChangeIds.push(c.id);
      console.log(`[NOISE] ID: ${c.id} | ${c.domain.name} (${c.page.url})`);
      console.log(`  Reason: ${reason}`);
      console.log(`  Title:  "${c.title}"\n`);
    } else {
      legitimateChangeIds.push(c.id);
      console.log(`[KEEP]  ID: ${c.id} | ${c.domain.name} (${c.page.url})`);
      console.log(`  Title:  "${c.title}"`);
      console.log(`  Added:  ${JSON.stringify(added.slice(0, 2))}\n`);
    }
  }

  console.log("--------------------------------------------------------------------------------");
  console.log(`Summary:`);
  console.log(`  Total Changes Audited : ${changes.length}`);
  console.log(`  Noise Changes (to delete): ${noiseChangeIds.length}`);
  console.log(`  Legitimate Changes (to keep): ${legitimateChangeIds.length}`);
  console.log("--------------------------------------------------------------------------------\n");

  if (isExecute && noiseChangeIds.length > 0) {
    console.log(`Deleting ${noiseChangeIds.length} noise changes...`);
    const deleteResult = await prisma.change.deleteMany({
      where: { id: { in: noiseChangeIds } },
    });
    console.log(`✓ Deleted ${deleteResult.count} noise changes and their associated UserAnalysis records successfully!`);
  } else if (!isExecute && noiseChangeIds.length > 0) {
    console.log("Dry run complete. Run with --execute to perform live deletion.");
  }
}

main()
  .catch((err) => {
    console.error("Error during noise changes cleanup:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
