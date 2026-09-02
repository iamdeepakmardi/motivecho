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
