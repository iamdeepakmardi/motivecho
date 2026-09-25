import { describe, it, expect, vi } from "vitest";
import { prisma } from "@/lib/prisma";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    domain: {
      findUnique: vi.fn().mockResolvedValue(null),
      create: vi.fn(),
      update: vi.fn(),
    },
    page: {
      createMany: vi.fn(),
      deleteMany: vi.fn(),
    },
  },
}));

import {
  extractUrlsFromXml,
  isUsefulRoute,
  inferPageCategory,
  discoverSitemapAndPages,
  syncDomainSitemap,
} from "./sitemap";

describe("extractUrlsFromXml", () => {
  it("extracts loc URLs from standard sitemap XML", () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://example.com/</loc>
    <lastmod>2026-01-01</lastmod>
  </url>
  <url>
    <loc>https://example.com/pricing</loc>
    <lastmod>2026-01-02</lastmod>
  </url>
  <url>
    <loc>  https://example.com/changelog  </loc>
  </url>
</urlset>`;

    const urls = extractUrlsFromXml(xml);
    expect(urls).toEqual([
      "https://example.com/",
      "https://example.com/pricing",
      "https://example.com/changelog",
    ]);
  });

  it("extracts loc URLs from sitemap index XML", () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap>
    <loc>https://example.com/pages-sitemap.xml</loc>
  </sitemap>
  <sitemap>
    <loc>https://example.com/posts-sitemap.xml</loc>
  </sitemap>
</sitemapindex>`;

    const urls = extractUrlsFromXml(xml);
    expect(urls).toEqual([
      "https://example.com/pages-sitemap.xml",
      "https://example.com/posts-sitemap.xml",
    ]);
  });

  it("returns empty array for empty or invalid XML", () => {
    expect(extractUrlsFromXml("")).toEqual([]);
    expect(
      extractUrlsFromXml("<html><body>No sitemap here</body></html>"),
    ).toEqual([]);
  });
});

describe("isUsefulRoute", () => {
  it("keeps root and content routes", () => {
    expect(isUsefulRoute("/")).toBe(true);
    expect(isUsefulRoute("/pricing")).toBe(true);
    expect(isUsefulRoute("/changelog")).toBe(true);
    expect(isUsefulRoute("/features/real-time")).toBe(true);
  });

  it("filters out static files and images", () => {
    expect(isUsefulRoute("/logo.png")).toBe(false);
    expect(isUsefulRoute("/banner.jpg")).toBe(false);
    expect(isUsefulRoute("/app.js")).toBe(false);
    expect(isUsefulRoute("/styles.css")).toBe(false);
    expect(isUsefulRoute("/whitepaper.pdf")).toBe(false);
  });

  it("filters out WordPress junk, feeds, and authentication pages", () => {
    expect(isUsefulRoute("/wp-content/uploads/2026/01/pic.jpg")).toBe(false);
    expect(isUsefulRoute("/tag/news")).toBe(false);
    expect(isUsefulRoute("/category/updates")).toBe(false);
    expect(isUsefulRoute("/login")).toBe(false);
    expect(isUsefulRoute("/signup")).toBe(false);
    expect(isUsefulRoute("/auth/callback")).toBe(false);
    expect(isUsefulRoute("/blog/page/2")).toBe(false);
  });

  it("filters out technical documentation, API references, and developer portals", () => {
    expect(isUsefulRoute("/docs")).toBe(false);
    expect(isUsefulRoute("/docs/api/endpoints")).toBe(false);
    expect(isUsefulRoute("/documentation/getting-started")).toBe(false);
    expect(isUsefulRoute("/api-reference/v1")).toBe(false);
    expect(isUsefulRoute("/developers/guides")).toBe(false);
    expect(isUsefulRoute("/apidocs")).toBe(false);
    expect(isUsefulRoute("/swagger/v2")).toBe(false);
    expect(isUsefulRoute("/sdk/node")).toBe(false);
  });

  it("filters out linear.app legacy docs routes found during audit", () => {
    expect(isUsefulRoute("/docs/billing-and-plans")).toBe(false);
    expect(isUsefulRoute("/docs/changes-to-linears-pricing-plans")).toBe(false);
  });
});

describe("inferPageCategory", () => {
  it("categorizes pricing paths", () => {
    const res = inferPageCategory("/pricing");
    expect(res.pageType).toBe("pricing");
    expect(res.priority).toBe(98);
    expect(res.isRecommended).toBe(true);

    expect(inferPageCategory("/plans").pageType).toBe("pricing");
    expect(inferPageCategory("/pricing-enterprise").pageType).toBe("pricing");
  });

  it("categorizes changelog hubs vs changelog leaves", () => {
    const hubRes = inferPageCategory("/changelog");
    expect(hubRes.pageType).toBe("changelog_hub");
    expect(hubRes.priority).toBe(95);
    expect(hubRes.isRecommended).toBe(true);

    expect(inferPageCategory("/releases").pageType).toBe("changelog_hub");
    expect(inferPageCategory("/whats-new").pageType).toBe("changelog_hub");

    // Leaf entries
    const leafRes = inferPageCategory("/changelog/2026-03-01-new-feature");
    expect(leafRes.pageType).toBe("changelog_leaf");
    expect(leafRes.priority).toBe(35);
    expect(leafRes.isRecommended).toBe(false);

    expect(inferPageCategory("/releases/2025-12").pageType).toBe(
      "changelog_leaf",
    );
  });

  it("regression: correctly classifies all Linear.app legacy release leaf pages as non-recommended changelog_leaf", () => {
    const offendingPaths = [
      "/releases/2020-12",
      "/releases/2021-06",
      "/releases/2022",
      "/releases/figma",
    ];

    for (const path of offendingPaths) {
      const result = inferPageCategory(path);
      expect(result.pageType).toBe("changelog_leaf");
      expect(result.isRecommended).toBe(false);
      expect(result.priority).toBeLessThanOrEqual(50);
    }
  });

  it("Bug 1: eliminates pricing regex false positives on leaf changelog/blog paths", () => {
    const changelogLeaves = [
      "/changelog/lower-pricing-for-log-drains",
      "/releases/new-pricing-tiers-announced",
      "/whats-new/updated-plans-and-rates",
      "/updates/cheaper-pricing",
    ];

    for (const path of changelogLeaves) {
      const result = inferPageCategory(path);
      expect(result.pageType).toBe("changelog_leaf");
      expect(result.isRecommended).toBe(false);
      expect(result.priority).toBe(35);
    }

    const blogLeaves = [
      "/blog/lower-pricing-for-startups",
      "/posts/enterprise-rates-breakdown",
    ];

    for (const path of blogLeaves) {
      const result = inferPageCategory(path);
      expect(result.pageType).toBe("content");
      expect(result.isRecommended).toBe(false);
      expect(result.priority).toBe(30);
    }

    // Genuine pricing pages remain recommended pricing hubs
    const truePricingHubs = [
      "/pricing",
      "/pricing/",
      "/plans",
      "/rates",
      "/pricing-enterprise",
      "/pricing/enterprise",
    ];

    for (const path of truePricingHubs) {
      const result = inferPageCategory(path);
      expect(result.pageType).toBe("pricing");
      expect(result.isRecommended).toBe(true);
      expect(result.priority).toBe(98);
    }
  });

  it("categorizes homepage", () => {
    const res = inferPageCategory("/");
    expect(res.pageType).toBe("homepage");
    expect(res.priority).toBe(90);
    expect(res.isRecommended).toBe(true);
  });

  it("categorizes product and features", () => {
    const res = inferPageCategory("/features/monitoring");
    expect(res.pageType).toBe("features");
    expect(res.priority).toBe(82);
    expect(res.isRecommended).toBe(false);

    expect(inferPageCategory("/solutions/enterprise").pageType).toBe(
      "features",
    );
  });

  it("categorizes compare pages", () => {
    const res = inferPageCategory("/compare/stripe-vs-paddle");
    expect(res.pageType).toBe("compare");
    expect(res.priority).toBe(75);
  });

  it("categorizes security and compliance", () => {
    const res = inferPageCategory("/security");
    expect(res.pageType).toBe("security");
    expect(res.priority).toBe(85);

    expect(inferPageCategory("/trust").pageType).toBe("security");
  });

  it("categorizes blog and content", () => {
    const res = inferPageCategory("/blog/how-we-built-radar");
    expect(res.pageType).toBe("content");
    expect(res.priority).toBe(30);
  });
});

describe("discoverSitemapAndPages", () => {
  it("throws error for invalid domain inputs or non-HTML resource files", async () => {
    await expect(discoverSitemapAndPages("")).rejects.toThrow();
    await expect(discoverSitemapAndPages("nodotdomain")).rejects.toThrow();
    await expect(
      discoverSitemapAndPages("https://example.com/whitepaper.pdf"),
    ).rejects.toThrow("Cannot monitor .pdf static files");
  });

  it("handles discovery and attaches canonical domain and default pages", async () => {
    const res = await discoverSitemapAndPages("https://example.com");
    expect(res.canonicalDomain).toBe("example.com");
    expect(res.domainName).toBe("Example");
    expect(res.pages.length).toBeGreaterThanOrEqual(1);
    expect(res.pages.some((p) => p.path === "/")).toBe(true);
    expect(res.pages.some((p) => p.path === "/pricing")).toBe(true);
    expect(Array.isArray(res.allDiscoveredPages)).toBe(true);
  });

  it("preserves and prioritizes a manually entered custom deep URL", async () => {
    const res = await discoverSitemapAndPages(
      "https://linear.app/custom-feature-landing",
    );
    expect(res.canonicalDomain).toBe("linear.app");
    const customPage = res.pages.find(
      (p) => p.path === "/custom-feature-landing",
    );
    expect(customPage).toBeDefined();
    expect(customPage?.isRecommended).toBe(true);
    expect(customPage?.priority).toBeGreaterThanOrEqual(90);
  });
});

describe("syncDomainSitemap (Item 6 & 20)", () => {
  it("does not update lastSitemapSyncAt and sets domain.lastError when sitemap returns HTTP error (Item 6)", async () => {
    vi.mocked(prisma.domain.findUnique).mockResolvedValue({
      id: "domain-1",
      canonicalDomain: "competitor.com",
      sitemapUrl: "https://competitor.com/sitemap.xml",
      crawlStatus: "active",
      lastSitemapSyncAt: null,
      pages: [],
    } as any);

    // Mock global fetch returning 404
    const originalFetch = global.fetch;
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      statusText: "Not Found",
    } as any);

    const res = await syncDomainSitemap("domain-1");

    expect(res.error).toContain("404");
    expect(prisma.domain.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "domain-1" },
        data: expect.objectContaining({
          lastError: expect.stringContaining("404"),
        }),
      }),
    );

    // Verify lastSitemapSyncAt was NOT stamped on failure
    expect(prisma.domain.update).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          lastSitemapSyncAt: expect.any(Date),
        }),
      }),
    );

    global.fetch = originalFetch;
  });

  it("blocks internal/private SSRF sitemap URLs (Item 20)", async () => {
    vi.mocked(prisma.domain.findUnique).mockResolvedValue({
      id: "domain-ssrf",
      canonicalDomain: "competitor.com",
      sitemapUrl: "http://169.254.169.254/latest/meta-data",
      crawlStatus: "active",
      pages: [],
    } as any);

    const res = await syncDomainSitemap("domain-ssrf");

    expect(res.error).toContain("Unsafe");
    expect(prisma.domain.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "domain-ssrf" },
        data: expect.objectContaining({
          lastError: expect.stringContaining("Blocked unsafe sitemap host"),
        }),
      }),
    );
  });
});
