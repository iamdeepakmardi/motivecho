import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "./route";
import { getAuthenticatedUser, getUserProfile } from "@/lib/supabase/server";
import { enrollDomainForUser } from "@/lib/services/domain";

vi.mock("@/lib/supabase/server", () => ({
  getAuthenticatedUser: vi.fn(),
  getUserProfile: vi.fn(),
}));

vi.mock("@/lib/services/domain", () => ({
  enrollDomainForUser: vi.fn(),
  enrollMultipleDomainsForUser: vi.fn(),
}));

describe("POST /api/domains/add (Subscription Gating)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 if user is unauthenticated", async () => {
    vi.mocked(getAuthenticatedUser).mockResolvedValue(null as any);

    const req = new Request("http://localhost:3000/api/domains/add", {
      method: "POST",
      body: JSON.stringify({ domain: "competitor.com" }),
    });

    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("returns 403 SUBSCRIPTION_REQUIRED when subscriptionStatus is not active", async () => {
    vi.mocked(getAuthenticatedUser).mockResolvedValue({
      id: "user-free-1",
      email: "free@example.com",
    } as any);

    vi.mocked(getUserProfile).mockResolvedValue({
      id: "user-free-1",
      email: "free@example.com",
      plan: "free",
      subscriptionStatus: "none",
    } as any);

    const req = new Request("http://localhost:3000/api/domains/add", {
      method: "POST",
      body: JSON.stringify({ domain: "competitor.com" }),
    });

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(403);
    expect(json.code).toBe("SUBSCRIPTION_REQUIRED");
    expect(enrollDomainForUser).not.toHaveBeenCalled();
  });

  it("allows domain enrollment when user has subscriptionStatus active", async () => {
    vi.mocked(getAuthenticatedUser).mockResolvedValue({
      id: "user-pro-1",
      email: "pro@example.com",
    } as any);

    vi.mocked(getUserProfile).mockResolvedValue({
      id: "user-pro-1",
      email: "pro@example.com",
      plan: "pro",
      subscriptionStatus: "active",
    } as any);

    vi.mocked(enrollDomainForUser).mockResolvedValue({
      success: true,
      domainId: "dom-123",
      canonicalDomain: "competitor.com",
    } as any);

    const req = new Request("http://localhost:3000/api/domains/add", {
      method: "POST",
      body: JSON.stringify({ domain: "competitor.com" }),
    });

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(enrollDomainForUser).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "user-pro-1",
        rawDomain: "competitor.com",
      }),
    );
  });

  it("rejects malicious SSRF / cloud-metadata sitemapUrl inputs with 400 Bad Request (Item 20)", async () => {
    vi.mocked(getAuthenticatedUser).mockResolvedValue({
      id: "user-pro-1",
      email: "pro@example.com",
    } as any);

    vi.mocked(getUserProfile).mockResolvedValue({
      id: "user-pro-1",
      email: "pro@example.com",
      plan: "pro",
      subscriptionStatus: "active",
    } as any);

    const req = new Request("http://localhost:3000/api/domains/add", {
      method: "POST",
      body: JSON.stringify({
        domain: "stripe.com",
        sitemapUrl: "http://169.254.169.254/latest/meta-data",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toContain("Invalid sitemap URL");
    expect(enrollDomainForUser).not.toHaveBeenCalled();
  });

  it("accepts valid XML sitemap URLs and proceeds with enrollment", async () => {
    vi.mocked(getAuthenticatedUser).mockResolvedValue({
      id: "user-pro-1",
      email: "pro@example.com",
    } as any);

    vi.mocked(getUserProfile).mockResolvedValue({
      id: "user-pro-1",
      email: "pro@example.com",
      plan: "pro",
      subscriptionStatus: "active",
    } as any);

    vi.mocked(enrollDomainForUser).mockResolvedValue({
      success: true,
      domain: { id: "domain-1", name: "Cloudflare" },
    } as any);

    const req = new Request("http://localhost:3000/api/domains/add", {
      method: "POST",
      body: JSON.stringify({
        domain: "cloudflare.com",
        sitemapUrl: "https://cloudflare.com/sitemap.xml",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(enrollDomainForUser).toHaveBeenCalledWith(
      expect.objectContaining({
        rawDomain: "cloudflare.com",
        sitemapUrl: "https://cloudflare.com/sitemap.xml",
      }),
    );
  });
});
