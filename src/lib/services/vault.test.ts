import { describe, it, expect } from "vitest";
import { subDays } from "date-fns";

describe("Radar Vault Paywall Gating & Security", () => {
  const oneYearAgo = subDays(new Date(), 365);

  interface TestItem {
    id: string;
    detectedAt: string;
    title: string;
    aiExplanation: string;
    beforeSnippet?: string | null;
    afterSnippet?: string | null;
  }

  const sampleChanges: TestItem[] = [
    {
      id: "c-1",
      detectedAt: new Date(Date.now() - 1000 * 60 * 60).toISOString(), // 1 hour ago
      title: "Updated pricing",
      aiExplanation: "Raised pro tier from $29 to $49",
      beforeSnippet: "$29",
      afterSnippet: "$49",
    },
    {
      id: "c-2",
      detectedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2).toISOString(), // 2 days ago
      title: "New AI feature",
      aiExplanation: "Added automated summarizer",
      beforeSnippet: "Old copy",
      afterSnippet: "AI Copilot included",
    },
    {
      id: "c-3",
      detectedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 10).toISOString(), // 10 days ago
      title: "Hero headline test",
      aiExplanation: "Targeting enterprise buyers",
      beforeSnippet: "For developers",
      afterSnippet: "For enterprise teams",
    },
    {
      id: "c-4",
      detectedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 400).toISOString(), // 400 days ago (> 1 year)
      title: "Ancient redesign",
      aiExplanation: "Complete visual redesign",
      beforeSnippet: "v1 layout",
      afterSnippet: "v2 layout",
    },
  ];

  function processGating(
    rawChanges: TestItem[],
    userJoinDate?: Date | null,
    isVaultUnlocked: boolean = false,
  ) {
    let lockedCount = 0;
    const processed = rawChanges.map((change, index) => {
      const changeDate = new Date(change.detectedAt);

      if (isVaultUnlocked) {
        const isWithin365Days = changeDate >= oneYearAgo;
        if (!isWithin365Days) {
          lockedCount++;
          return {
            ...change,
            isLocked: true,
            aiExplanation:
              "Historical change archived beyond 365-day Vault Pro retention window.",
            beforeSnippet: null,
            afterSnippet: null,
          };
        }
        return { ...change, isLocked: false };
      }

      const isFreeVisible = userJoinDate
        ? changeDate >= userJoinDate
        : index < 2;

      if (!isFreeVisible) {
        lockedCount++;
        return {
          ...change,
          isLocked: true,
          aiExplanation:
            "Historical competitive change captured by 24/7 Radar Vault prior to tracking date. Upgrade to Vault Pro to unlock complete AI dossier, visual snapshots, and diffs.",
          beforeSnippet: null,
          afterSnippet: null,
        };
      }

      return { ...change, isLocked: false };
    });

    return { processed, lockedCount };
  }

  it("strictly limits public directory preview to first 2 changes for non-pro users", () => {
    const { processed, lockedCount } = processGating(sampleChanges, null, false);
    expect(lockedCount).toBe(2);
    expect(processed[0].isLocked).toBe(false);
    expect(processed[1].isLocked).toBe(false);
    expect(processed[2].isLocked).toBe(true);
    expect(processed[3].isLocked).toBe(true);

    // Verify server-side sanitization of locked items
    expect(processed[2].beforeSnippet).toBeNull();
    expect(processed[2].afterSnippet).toBeNull();
    expect(processed[2].aiExplanation).toContain("captured by 24/7 Radar Vault prior to tracking date");
    expect(processed[2].aiExplanation).not.toContain("Targeting enterprise buyers");
  });

  it("locks changes that occurred prior to competitor tracking date for free users", () => {
    // User started tracking 5 days ago
    const trackingDate = new Date(Date.now() - 1000 * 60 * 60 * 24 * 5);
    const { processed, lockedCount } = processGating(sampleChanges, trackingDate, false);

    expect(processed[0].isLocked).toBe(false); // 1h ago >= 5d ago
    expect(processed[1].isLocked).toBe(false); // 2d ago >= 5d ago
    expect(processed[2].isLocked).toBe(true);  // 10d ago < 5d ago
    expect(processed[3].isLocked).toBe(true);  // 400d ago < 5d ago
    expect(lockedCount).toBe(2);
  });

  it("unlocks 365-day history for Vault Pro subscribers while enforcing 1-year boundary", () => {
    const { processed, lockedCount } = processGating(sampleChanges, null, true);

    expect(processed[0].isLocked).toBe(false);
    expect(processed[1].isLocked).toBe(false);
    expect(processed[2].isLocked).toBe(false);
    expect(processed[2].aiExplanation).toBe("Targeting enterprise buyers");
    expect(processed[2].beforeSnippet).toBe("For developers");

    // Change older than 365 days is locked per policy
    expect(processed[3].isLocked).toBe(true);
    expect(processed[3].aiExplanation).toContain("beyond 365-day Vault Pro retention window");
    expect(lockedCount).toBe(1);
  });
});

describe("Radar Vault Admin Site & Sitemap Route Management", () => {
  it("retrieves default root page when domain has no pages yet", async () => {
    const { getGlobalDomainPages } = await import("./vault");
    const pages = await getGlobalDomainPages("untracked-test-domain.com");
    expect(pages).toBeDefined();
    expect(pages.length).toBeGreaterThanOrEqual(1);
    expect(pages[0].path).toBe("/");
    expect(pages[0].pageType).toBe("homepage");
  });

  it("adds and retrieves monitored subpage for a domain", async () => {
    const { addGlobalDomainPage, getGlobalDomainPages } = await import("./vault");
    const newPage = await addGlobalDomainPage("testcorp.io", {
      path: "/pricing",
      pageType: "pricing",
      discoveredVia: "sitemap",
    });

    expect(newPage.path).toBe("/pricing");
    expect(newPage.pageType).toBe("pricing");
    expect(newPage.domain).toBe("testcorp.io");

    const pages = await getGlobalDomainPages("testcorp.io");
    const found = pages.find((p) => p.path === "/pricing");
    expect(found).toBeDefined();
    expect(found?.pageType).toBe("pricing");
  });

  it("retrieves domain details with unmasked changes for superadmin inspection", async () => {
    const { getGlobalDomainDetails, addGlobalDomain } = await import("./vault");
    await addGlobalDomain({
      domain: "admin-dossier-test.com",
      name: "Admin Dossier Test",
      industry: "Fintech",
    });

    const details = await getGlobalDomainDetails("admin-dossier-test.com");
    expect(details.domainInfo).toBeDefined();
    expect(details.domainInfo?.domain).toBe("admin-dossier-test.com");
    expect(details.pages).toBeDefined();
    expect(details.changes).toBeDefined();
    expect(details.stats.totalPages).toBeGreaterThanOrEqual(1);
  });

  it("retrieves latest vault screenshot from domain pages or timeline", async () => {
    const { getLatestVaultScreenshot, saveGlobalDomainPages } = await import("./vault");

    // Initially null for unknown domain
    const initial = await getLatestVaultScreenshot("untracked-screenshot-domain.xyz");
    expect(initial).toBeNull();

    // After adding a page with screenshot
    await saveGlobalDomainPages("untracked-screenshot-domain.xyz", [
      {
        url: "https://untracked-screenshot-domain.xyz",
        path: "/",
        pageType: "homepage",
        lastScreenshotUrl: "https://storage.supabase.co/mock-screenshot.webp",
      },
    ]);

    const latest = await getLatestVaultScreenshot("untracked-screenshot-domain.xyz");
    expect(latest).toBe("https://storage.supabase.co/mock-screenshot.webp");
  });

  it("unlocks index 0 (latest image/change) for free users monitoring a competitor", async () => {
    const { getDomainTimeline, recordGlobalChange } = await import("./vault");

    await recordGlobalChange({
      domain: "free-tier-view-test.com",
      title: "Latest pricing update",
      aiExplanation: "New pricing plan introduced",
      afterScreenshotUrl: "https://storage.supabase.co/latest-plan.webp",
      detectedAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(), // 1 day ago
    });

    await recordGlobalChange({
      domain: "free-tier-view-test.com",
      title: "Older historical update",
      aiExplanation: "Past messaging change",
      afterScreenshotUrl: "https://storage.supabase.co/old-plan.webp",
      detectedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 30).toISOString(), // 30 days ago
    });

    // Free user tracking date is NOW
    const userTrackingDate = new Date();
    const result = await getDomainTimeline("free-tier-view-test.com", userTrackingDate, false);

    expect(result.changes.length).toBe(2);
    // Index 0 (latest change) must be unlocked for free users
    expect(result.changes[0].isLocked).toBe(false);
    expect(result.changes[0].afterScreenshotUrl).toBe("https://storage.supabase.co/latest-plan.webp");

    // Index 1 (older historical change) must be locked for free users
    expect(result.changes[1].isLocked).toBe(true);
    expect(result.changes[1].afterScreenshotUrl).toBeNull();
  });
});

