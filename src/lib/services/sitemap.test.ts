import { describe, it, expect } from "vitest";
import {
  extractUrlsFromXml,
  isUsefulRoute,
  inferPageCategory,
  discoverSitemapAndPages,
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
    expect(extractUrlsFromXml("<html><body>No sitemap here</body></html>")).toEqual([]);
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
});

describe("inferPageCategory", () => {
  it("categorizes pricing paths", () => {
    const res = inferPageCategory("/pricing");
    expect(res.pageType).toBe("pricing");
    expect(res.priority).toBeGreaterThanOrEqual(95);
    expect(res.isRecommended).toBe(true);

    expect(inferPageCategory("/plans").pageType).toBe("pricing");
    expect(inferPageCategory("/pricing-enterprise").pageType).toBe("pricing");
  });

  it("categorizes changelog paths", () => {
    const res = inferPageCategory("/changelog");
    expect(res.pageType).toBe("changelog");
    expect(res.isRecommended).toBe(true);

    expect(inferPageCategory("/releases").pageType).toBe("changelog");
    expect(inferPageCategory("/whats-new").pageType).toBe("changelog");
  });

  it("categorizes homepage", () => {
    const res = inferPageCategory("/");
    expect(res.pageType).toBe("homepage");
    expect(res.isRecommended).toBe(true);
  });

  it("categorizes product and features", () => {
    const res = inferPageCategory("/features/monitoring");
    expect(res.pageType).toBe("features");
    expect(res.isRecommended).toBe(false);

    expect(inferPageCategory("/solutions/enterprise").pageType).toBe("features");
  });

  it("categorizes compare pages", () => {
    const res = inferPageCategory("/compare/stripe-vs-paddle");
    expect(res.pageType).toBe("compare");
  });

  it("categorizes security and compliance", () => {
    const res = inferPageCategory("/security");
    expect(res.pageType).toBe("security");

    expect(inferPageCategory("/trust").pageType).toBe("security");
  });
});

describe("discoverSitemapAndPages", () => {
  it("throws error for invalid domain inputs", async () => {
    await expect(discoverSitemapAndPages("")).rejects.toThrow("Please enter a valid website URL");
    await expect(discoverSitemapAndPages("nodotdomain")).rejects.toThrow("Please enter a valid website URL");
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
});
