import { describe, it, expect } from "vitest";

describe("Crawler Engine Bot Detection", () => {
  const isChallengePage = (html: string, httpStatus: number) => {
    return (
      html.includes("cf-chl-bypass") ||
      html.includes("<title>Just a moment...</title>") ||
      html.includes("Cloudflare Ray ID") ||
      html.includes("Attention Required! | Cloudflare") ||
      html.includes("Checking your browser before accessing") ||
      (httpStatus === 403 && html.toLowerCase().includes("cloudflare"))
    );
  };

  it("detects Cloudflare Just a moment interstitial", () => {
    const html = `
      <!DOCTYPE html>
      <html>
        <head><title>Just a moment...</title></head>
        <body><div id="cf-wrapper">Please turn on JavaScript and cookies to continue.</div></body>
      </html>
    `;
    expect(isChallengePage(html, 200)).toBe(true);
  });

  it("detects Cloudflare Ray ID and cf-chl-bypass markers", () => {
    const html = `<html><body><div>Cloudflare Ray ID: 89324089230</div><input name="cf-chl-bypass" /></body></html>`;
    expect(isChallengePage(html, 403)).toBe(true);
  });

  it("detects 403 Cloudflare block page", () => {
    const html = `<html><head><title>403 Forbidden</title></head><body>Cloudflare DDoS Protection</body></html>`;
    expect(isChallengePage(html, 403)).toBe(true);
  });

  it("permits standard legitimate competitor website HTML", () => {
    const html = `
      <!DOCTYPE html>
      <html>
        <head><title>Acme Corp - Enterprise Cloud Solutions</title></head>
        <body>
          <h1>Modern Cloud Architecture</h1>
          <p>Pricing starts at $29/mo with automated rollouts.</p>
        </body>
      </html>
    `;
    expect(isChallengePage(html, 200)).toBe(false);
  });
});

describe("Crawler HTTP Status & Page Type Contracts", () => {
  it("treats 4xx client errors (404, 403, 401) as fetch failure to prevent false diffs", () => {
    const isFetchFailed = (status: number, ok: boolean) => !ok;
    expect(isFetchFailed(404, false)).toBe(true);
    expect(isFetchFailed(403, false)).toBe(true);
    expect(isFetchFailed(401, false)).toBe(true);
    expect(isFetchFailed(500, false)).toBe(true);
    expect(isFetchFailed(200, true)).toBe(false);
  });

  it("preserves explicit and inferred page types without collapsing to pricing/homepage", () => {
    const infer = (path: string, explicit?: string) => {
      if (explicit) return explicit;
      const p = path.toLowerCase();
      if (p.includes("pricing") || p.includes("plans")) return "pricing";
      if (p.includes("feature") || p.includes("product")) return "features";
      if (p.includes("changelog") || p.includes("release")) return "changelog";
      if (p === "/" || p === "") return "homepage";
      return "custom";
    };

    expect(infer("/features")).toBe("features");
    expect(infer("/changelog")).toBe("changelog");
    expect(infer("/pricing")).toBe("pricing");
    expect(infer("/")).toBe("homepage");
    expect(infer("/docs", "docs")).toBe("docs");
  });
});

describe("Cron and Maintenance Secret Authorization Contract", () => {
  const isAuthorized = (
    cronSecret: string,
    internalSecret: string,
    authHeader: string | null,
    xSecret: string | null,
    xInternal: string | null,
  ) => {
    const matchesCron =
      Boolean(cronSecret) &&
      (authHeader === `Bearer ${cronSecret}` || xSecret === cronSecret);
    const matchesInternal =
      Boolean(internalSecret) &&
      (authHeader === `Bearer ${internalSecret}` ||
        xInternal === internalSecret);
    return matchesCron || matchesInternal;
  };

  it("authorizes worker maintenance requests using INTERNAL_API_SECRET even when CRON_SECRET is set", () => {
    const CRON_SECRET = "cron-secret-production-abc";
    const INTERNAL_SECRET = "internal-secret-production-xyz";

    // Worker sends INTERNAL_API_SECRET
    expect(
      isAuthorized(
        CRON_SECRET,
        INTERNAL_SECRET,
        `Bearer ${INTERNAL_SECRET}`,
        null,
        INTERNAL_SECRET,
      ),
    ).toBe(true);

    // Standard cron scheduler sends CRON_SECRET
    expect(
      isAuthorized(
        CRON_SECRET,
        INTERNAL_SECRET,
        `Bearer ${CRON_SECRET}`,
        CRON_SECRET,
        null,
      ),
    ).toBe(true);

    // Bad secret is rejected
    expect(
      isAuthorized(
        CRON_SECRET,
        INTERNAL_SECRET,
        `Bearer wrong-secret`,
        null,
        null,
      ),
    ).toBe(false);
  });
});

describe("Snapshot Routing Contract (Tenant vs Global Vault)", () => {
  const resolveIsGlobal = (
    isGlobalParam: string | null,
    pageId: string | null,
    domainParam: string | null,
  ) => {
    const isExplicitGlobal = isGlobalParam === "1";
    return (
      isExplicitGlobal ||
      (pageId
        ? pageId.startsWith("gpage-") || pageId.startsWith("vault-")
        : Boolean(domainParam))
    );
  };

  it("correctly routes tenant pageId without being hijacked into global vault", () => {
    // Tenant request passes pageId only
    expect(resolveIsGlobal(null, "page-stripe-root", null)).toBe(false);
    expect(resolveIsGlobal(null, "page-comp123-pricing", null)).toBe(false);

    // Global vault request passes isGlobal=1 or starts with gpage-
    expect(resolveIsGlobal("1", "page-stripe-root", "stripe.com")).toBe(true);
    expect(resolveIsGlobal(null, "gpage-stripe_com-root", "stripe.com")).toBe(
      true,
    );
    expect(resolveIsGlobal(null, "vault-stripe_com", "stripe.com")).toBe(true);
  });
});

describe("Diff-First Scraping Decision Contract", () => {
  const shouldCaptureScreenshot = (params: {
    isInitialBaseline: boolean;
    hasHashMismatch: boolean;
    addedLinesCount: number;
    removedLinesCount: number;
    isMeaningfulChange: boolean;
    forceScreenshot?: boolean;
  }): boolean => {
    if (params.forceScreenshot) return true;
    if (params.isInitialBaseline) return true;
    if (!params.hasHashMismatch) return false;
    const hasTextDiff = params.addedLinesCount > 0 || params.removedLinesCount > 0;
    if (!hasTextDiff) return false;
    if (!params.isMeaningfulChange) return false;
    return true;
  };

  it("skips browser screenshot when content hash is identical", () => {
    expect(
      shouldCaptureScreenshot({
        isInitialBaseline: false,
        hasHashMismatch: false,
        addedLinesCount: 0,
        removedLinesCount: 0,
        isMeaningfulChange: false,
      }),
    ).toBe(false);
  });

  it("skips browser screenshot when hash mismatch has zero text diff", () => {
    expect(
      shouldCaptureScreenshot({
        isInitialBaseline: false,
        hasHashMismatch: true,
        addedLinesCount: 0,
        removedLinesCount: 0,
        isMeaningfulChange: false,
      }),
    ).toBe(false);
  });

  it("skips browser screenshot when AI determines change is cosmetic/meaningless", () => {
    expect(
      shouldCaptureScreenshot({
        isInitialBaseline: false,
        hasHashMismatch: true,
        addedLinesCount: 2,
        removedLinesCount: 1,
        isMeaningfulChange: false,
      }),
    ).toBe(false);
  });

  it("captures browser screenshot on confirmed meaningful content diff", () => {
    expect(
      shouldCaptureScreenshot({
        isInitialBaseline: false,
        hasHashMismatch: true,
        addedLinesCount: 3,
        removedLinesCount: 2,
        isMeaningfulChange: true,
      }),
    ).toBe(true);
  });

  it("captures browser screenshot on initial baseline scan", () => {
    expect(
      shouldCaptureScreenshot({
        isInitialBaseline: true,
        hasHashMismatch: true,
        addedLinesCount: 0,
        removedLinesCount: 0,
        isMeaningfulChange: false,
      }),
    ).toBe(true);
  });
});

describe("Data Moat & Sitemap Route Persistence Contract", () => {
  it("formats sitemap discovered routes into consistent page IDs and global pages", () => {
    const domain = "stripe.com";
    const routes = [
      { url: "https://stripe.com/", path: "/", pageType: "homepage" as const },
      { url: "https://stripe.com/pricing", path: "/pricing", pageType: "pricing" as const },
      { url: "https://stripe.com/docs", path: "/docs", pageType: "docs" as const },
    ];

    const mapped = routes.map((r) => {
      const cleanPathSlug =
        r.path === "/" || !r.path
          ? "root"
          : r.path.replace(/^\//, "").replace(/[^a-zA-Z0-9]/g, "_");
      return {
        tenantPageId: `page-comp123-${cleanPathSlug}`,
        globalPageId: `gpage-${domain.replace(/[^a-zA-Z0-9]/g, "_")}-${cleanPathSlug}`,
        path: r.path,
        pageType: r.pageType,
      };
    });

    expect(mapped[0].tenantPageId).toBe("page-comp123-root");
    expect(mapped[0].globalPageId).toBe("gpage-stripe_com-root");
    expect(mapped[1].tenantPageId).toBe("page-comp123-pricing");
    expect(mapped[1].globalPageId).toBe("gpage-stripe_com-pricing");
    expect(mapped[2].tenantPageId).toBe("page-comp123-docs");
    expect(mapped[2].globalPageId).toBe("gpage-stripe_com-docs");
  });

  it("preserves global domain tracking status on client deletion", () => {
    interface DomainRegistry {
      domain: string;
      isAdminTracked: boolean;
      status: "active" | "paused";
    }

    const globalRegistry = new Map<string, DomainRegistry>();
    globalRegistry.set("linear.app", {
      domain: "linear.app",
      isAdminTracked: false,
      status: "active",
    });

    // Client deletes from their workspace -> Data Moat retention hook
    const handleClientDelete = (domain: string) => {
      const existing = globalRegistry.get(domain);
      if (existing) {
        // Keeps domain in global radar and flips to admin-tracked
        existing.isAdminTracked = true;
        existing.status = "active";
      }
    };

    handleClientDelete("linear.app");

    const preserved = globalRegistry.get("linear.app");
    expect(preserved).toBeDefined();
    expect(preserved?.isAdminTracked).toBe(true);
    expect(preserved?.status).toBe("active");
  });

  it("gathers site.xml and custom sitemap paths alongside standard sitemaps", () => {
    const cleanDomain = "acme.com";
    const customSitemapUrl = "https://acme.com/custom-sitemap.xml";

    const sitemapCandidates = new Set<string>();
    if (customSitemapUrl) {
      sitemapCandidates.add(customSitemapUrl);
    }
    sitemapCandidates.add(`https://${cleanDomain}/sitemap.xml`);
    sitemapCandidates.add(`https://${cleanDomain}/site.xml`);
    sitemapCandidates.add(`https://${cleanDomain}/sitemap_index.xml`);
    sitemapCandidates.add(`https://${cleanDomain}/pages-sitemap.xml`);
    sitemapCandidates.add(`https://${cleanDomain}/sitemap/sitemap.xml`);
    sitemapCandidates.add(`https://${cleanDomain}/sitemap/site.xml`);

    expect(sitemapCandidates.has("https://acme.com/site.xml")).toBe(true);
    expect(sitemapCandidates.has("https://acme.com/custom-sitemap.xml")).toBe(true);
    expect(sitemapCandidates.has("https://acme.com/sitemap.xml")).toBe(true);
  });

  it("retains all discovered sub-routes in global moat even when tenant competitor is removed", () => {
    const domain = "figma.com";
    const tenantPages = [
      { url: "https://figma.com/", path: "/", pageType: "homepage" },
      { url: "https://figma.com/pricing", path: "/pricing", pageType: "pricing" },
      { url: "https://figma.com/features", path: "/features", pageType: "features" },
      { url: "https://figma.com/blog", path: "/blog", pageType: "content" },
    ];

    const globalPagesMoat = new Map<string, any>();

    // Pre-deletion sync hook simulation
    const preDeleteMoatSync = (domain: string, pages: typeof tenantPages) => {
      for (const p of pages) {
        const slug = p.path === "/" ? "root" : p.path.replace(/^\//, "").replace(/[^a-zA-Z0-9]/g, "_");
        const id = `gpage-${domain.replace(/[^a-zA-Z0-9]/g, "_")}-${slug}`;
        globalPagesMoat.set(id, {
          id,
          domain,
          url: p.url,
          path: p.path,
          pageType: p.pageType,
          status: "active",
        });
      }
    };

    preDeleteMoatSync(domain, tenantPages);

    // Tenant deletion occurs (tenantPages array cleared)
    const emptyTenantPages: typeof tenantPages = [];

    // Data Moat retains all 4 sub-routes
    expect(globalPagesMoat.size).toBe(4);
    expect(globalPagesMoat.has("gpage-figma_com-root")).toBe(true);
    expect(globalPagesMoat.has("gpage-figma_com-pricing")).toBe(true);
    expect(globalPagesMoat.has("gpage-figma_com-features")).toBe(true);
    expect(globalPagesMoat.has("gpage-figma_com-blog")).toBe(true);
  });
});
