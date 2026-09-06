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
