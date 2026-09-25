import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "./route";
import { getAuthenticatedUser, getUserProfile } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { analyzeChangeMotive } from "@/lib/ai/gemini";

vi.mock("@/lib/supabase/server", () => ({
  getAuthenticatedUser: vi.fn(),
  getUserProfile: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    change: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    trackedDomain: {
      findUnique: vi.fn(),
    },
    userAnalysis: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
  },
}));

vi.mock("@/lib/ai/gemini", () => ({
  analyzeChangeMotive: vi.fn(),
}));

describe("POST /api/changes/[id]/analyze (Subscription & Multi-Tenant IDOR Gating)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 Unauthorized if user is not logged in", async () => {
    vi.mocked(getAuthenticatedUser).mockResolvedValue(null);

    const req = new Request("http://localhost:3000/api/changes/c1/analyze", {
      method: "POST",
    });
    const res = await POST(req, { params: Promise.resolve({ id: "c1" }) });

    expect(res.status).toBe(401);
  });

  it("allows free tier users to generate AI motive analysis for tracked competitors", async () => {
    vi.mocked(getAuthenticatedUser).mockResolvedValue({
      id: "user-free-1",
      email: "free@example.com",
    } as any);

    vi.mocked(prisma.change.findUnique).mockResolvedValue({
      id: "c1",
      domainId: "d1",
      pageId: "p1",
      addedLines: ["New pricing tier"],
      removedLines: [],
      domain: { name: "Stripe", canonicalDomain: "stripe.com" },
      page: { url: "https://stripe.com/pricing", pageType: "pricing" },
    } as any);

    vi.mocked(prisma.trackedDomain.findUnique).mockResolvedValue({
      id: "td-1",
      userId: "user-free-1",
      domainId: "d1",
      removedAt: null,
    } as any);

    vi.mocked(prisma.userAnalysis.findUnique).mockResolvedValue(null);
    vi.mocked(analyzeChangeMotive).mockResolvedValue({
      threatScore: 85,
      strategicMotive: "New enterprise plan launched",
      recommendedAction: "Review competitive pricing matrix",
    } as any);

    vi.mocked(prisma.userAnalysis.create).mockResolvedValue({
      id: "ua-1",
      userId: "user-free-1",
      changeId: "c1",
      threatScore: 85,
    } as any);

    const req = new Request("http://localhost:3000/api/changes/c1/analyze", {
      method: "POST",
    });
    const res = await POST(req, { params: Promise.resolve({ id: "c1" }) });

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.analysis).toBeDefined();
    expect(analyzeChangeMotive).toHaveBeenCalled();
  });

  it("returns 404 when change is not found", async () => {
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

    vi.mocked(prisma.change.findUnique).mockResolvedValue(null);

    const req = new Request(
      "http://localhost:3000/api/changes/c-unknown/analyze",
      {
        method: "POST",
      },
    );
    const res = await POST(req, {
      params: Promise.resolve({ id: "c-unknown" }),
    });

    expect(res.status).toBe(404);
  });

  it("returns 403 when active user does NOT track the competitor domain (Multi-Tenant IDOR Protection)", async () => {
    vi.mocked(getAuthenticatedUser).mockResolvedValue({
      id: "user-pro-attacker",
      email: "attacker@example.com",
    } as any);

    vi.mocked(getUserProfile).mockResolvedValue({
      id: "user-pro-attacker",
      email: "attacker@example.com",
      plan: "pro",
      subscriptionStatus: "active",
    } as any);

    vi.mocked(prisma.change.findUnique).mockResolvedValue({
      id: "c1",
      domainId: "domain-victim",
      addedLines: ["Pricing increased"],
      removedLines: [],
      domain: { name: "Victim Competitor", canonicalDomain: "victim.com" },
      page: { url: "https://victim.com/pricing", pageType: "pricing" },
    } as any);

    // Attacker does NOT track domain-victim
    vi.mocked(prisma.trackedDomain.findUnique).mockResolvedValue(null);

    const req = new Request("http://localhost:3000/api/changes/c1/analyze", {
      method: "POST",
    });
    const res = await POST(req, { params: Promise.resolve({ id: "c1" }) });

    expect(res.status).toBe(403);
    const json = await res.json();
    expect(json.error).toContain("You must track this competitor");
    expect(analyzeChangeMotive).not.toHaveBeenCalled();
  });

  it("successfully triggers Gemini AI and saves analysis when user is active and tracks domain", async () => {
    vi.mocked(getAuthenticatedUser).mockResolvedValue({
      id: "user-pro-owner",
      email: "owner@example.com",
    } as any);

    vi.mocked(getUserProfile).mockResolvedValue({
      id: "user-pro-owner",
      email: "owner@example.com",
      plan: "pro",
      subscriptionStatus: "active",
    } as any);

    vi.mocked(prisma.change.findUnique).mockResolvedValue({
      id: "c1",
      domainId: "domain-linear",
      addedLines: ["Introduced Enterprise Tier: $49/mo"],
      removedLines: ["Enterprise: Contact Us"],
      domain: { name: "Linear", canonicalDomain: "linear.app" },
      page: { url: "https://linear.app/pricing", pageType: "pricing" },
      relevanceScore: null,
    } as any);

    // User actively tracks domain-linear
    vi.mocked(prisma.trackedDomain.findUnique).mockResolvedValue({
      id: "td-1",
      userId: "user-pro-owner",
      domainId: "domain-linear",
      removedAt: null,
      relevancePrompt: "Focus on pricing updates",
    } as any);

    vi.mocked(prisma.userAnalysis.findUnique).mockResolvedValue(null);

    vi.mocked(analyzeChangeMotive).mockResolvedValue({
      isMeaningfulChange: true,
      relevanceScore: 92,
      relevanceReason: "Direct pricing tier modification",
      title: "Linear adds $49/mo Enterprise Tier",
      type: "pricing",
      impact: "high",
      threatScore: 85,
      motiveDecoded:
        "Monetize mid-market teams previously requiring custom sales contracts.",
      salesCounterScript: "Showcase transparent unlimited seat predictability.",
      counterMove: "Publish comparison landing page.",
      aiExplanation: "Linear introduced self-serve enterprise pricing.",
      whyItMatters: "Direct mid-market expansion.",
      competitiveImplication: "Threat to custom pricing competitors.",
      recommendedAction: "Review sales talking points.",
      riskScoreDelta: 5,
    });

    vi.mocked(prisma.userAnalysis.create).mockResolvedValue({
      id: "ua-1",
      userId: "user-pro-owner",
      changeId: "c1",
      threatScore: 85,
      motiveDecoded: "Monetize mid-market teams...",
    } as any);

    const req = new Request("http://localhost:3000/api/changes/c1/analyze", {
      method: "POST",
    });
    const res = await POST(req, { params: Promise.resolve({ id: "c1" }) });

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.analysis).toBeDefined();
    expect(analyzeChangeMotive).toHaveBeenCalledWith(
      expect.objectContaining({
        domain: "linear.app",
        relevancePrompt: "Focus on pricing updates",
      }),
    );
  });
});
