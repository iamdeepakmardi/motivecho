import { describe, it, expect, vi, beforeEach } from "vitest";
import { enrollMultipleDomainsForUser } from "./domain";
import { prisma } from "@/lib/prisma";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
    },
    trackedDomain: {
      count: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      findMany: vi.fn(),
    },
    domain: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    page: {
      create: vi.fn(),
      updateMany: vi.fn(),
    },
  },
}));

describe("enrollMultipleDomainsForUser (Batch Onboarding)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("throws an error if no domains are provided", async () => {
    await expect(
      enrollMultipleDomainsForUser({
        userId: "user-123",
        items: [],
      }),
    ).rejects.toThrow("No domains provided for enrollment");
  });

  it("enforces plan quota atomically for batch additions", async () => {
    // User is on free plan (maxAllowed: 2) and already tracking 1 competitor
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ plan: "free" } as any);
    vi.mocked(prisma.trackedDomain.count).mockResolvedValue(1);

    // Trying to add 2 more domains (1 + 2 = 3 > 2) should throw
    await expect(
      enrollMultipleDomainsForUser({
        userId: "user-123",
        items: [
          { rawDomain: "stripe.com" },
          { rawDomain: "paddle.com" },
        ],
      }),
    ).rejects.toThrow("Plan limit would be exceeded");
  });

  it("allows enrolling 2 domains on free plan when current count is 0", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ plan: "free" } as any);
    vi.mocked(prisma.trackedDomain.count).mockResolvedValue(0);
    vi.mocked(prisma.trackedDomain.findMany).mockResolvedValue([]);

    // Mock domain creation
    vi.mocked(prisma.domain.findUnique).mockResolvedValue(null);
    vi.mocked(prisma.domain.create).mockImplementation(({ data }: any) => {
      return Promise.resolve({
        id: `dom-${data.canonicalDomain}`,
        canonicalDomain: data.canonicalDomain,
        name: data.name,
        crawlStatus: "crawling",
        pages: [],
      }) as any;
    });

    const result = await enrollMultipleDomainsForUser({
      userId: "user-123",
      items: [
        {
          rawDomain: "stripe.com",
          selectedPages: [{ url: "https://stripe.com/pricing", pageType: "pricing" }],
          allDiscoveredPages: [
            { url: "https://stripe.com/pricing", pageType: "pricing" },
            { url: "https://stripe.com/changelog", pageType: "changelog" },
          ],
        },
        {
          rawDomain: "paddle.com",
          selectedPages: [{ url: "https://paddle.com/pricing", pageType: "pricing" }],
        },
      ],
    });

    expect(result.success).toBe(true);
    expect(result.totalEnrolled).toBe(2);
    expect(result.results.length).toBe(2);
    expect(result.message).toContain("Stripe and Paddle");
  });
});
