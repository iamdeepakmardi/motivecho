import { describe, it, expect, vi, beforeEach } from "vitest";
import { enrollMultipleDomainsForUser, enrollDomainForUser } from "./domain";
import { prisma } from "@/lib/prisma";
import { triggerWorkerCrawl } from "@/lib/services/pages";

vi.mock("@/lib/services/pages", () => ({
  triggerWorkerCrawl: vi.fn().mockResolvedValue(undefined),
}));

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
      update: vi.fn(),
    },
    trackedPage: {
      upsert: vi.fn(),
      create: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      deleteMany: vi.fn(),
      count: vi.fn(),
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
    // User already tracks 19 competitors (limit is 20)
    vi.mocked(prisma.trackedDomain.count).mockResolvedValue(19);

    // Trying to add 2 more domains (19 + 2 = 21 > 20) should throw
    await expect(
      enrollMultipleDomainsForUser({
        userId: "user-123",
        items: [{ rawDomain: "stripe.com" }, { rawDomain: "paddle.com" }],
      }),
    ).rejects.toThrow("Competitor limit would be exceeded");
  });

  it("allows enrolling domains when within plan quota", async () => {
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
          selectedPages: [
            { url: "https://stripe.com/pricing", pageType: "pricing" },
          ],
          allDiscoveredPages: [
            { url: "https://stripe.com/pricing", pageType: "pricing" },
            { url: "https://stripe.com/changelog", pageType: "changelog" },
          ],
        },
        {
          rawDomain: "paddle.com",
          selectedPages: [
            { url: "https://paddle.com/pricing", pageType: "pricing" },
          ],
        },
      ],
    });

    expect(result.success).toBe(true);
    expect(result.totalEnrolled).toBe(2);
    expect(result.results.length).toBe(2);
    expect(result.message).toContain("Stripe and Paddle");
  });

  it("staggers crawl delaySeconds monotonically across all domains in a batch (Free Tier anti-collision)", async () => {
    vi.mocked(prisma.trackedDomain.count).mockResolvedValue(0);
    vi.mocked(prisma.trackedDomain.findMany).mockResolvedValue([]);
    vi.mocked(prisma.domain.findUnique).mockResolvedValue(null);
    vi.mocked(triggerWorkerCrawl).mockClear();

    vi.mocked(prisma.domain.create).mockImplementation(({ data }: any) => {
      return Promise.resolve({
        id: `dom-${data.canonicalDomain}`,
        canonicalDomain: data.canonicalDomain,
        name: data.name,
        crawlStatus: "crawling",
        pages: (data.pages?.create || []).map((p: any, idx: number) => ({
          id: `page-${data.canonicalDomain}-${idx}`,
          url: p.url,
          pageType: p.pageType,
          isDiscovered: p.isDiscovered,
          snapshots: [],
        })),
      }) as any;
    });

    await enrollMultipleDomainsForUser({
      userId: "user-123",
      items: [
        {
          rawDomain: "domain-one.com",
          selectedPages: [
            { url: "https://domain-one.com", pageType: "homepage" },
            { url: "https://domain-one.com/pricing", pageType: "pricing" },
          ],
        },
        {
          rawDomain: "domain-two.com",
          selectedPages: [
            { url: "https://domain-two.com", pageType: "homepage" },
            { url: "https://domain-two.com/pricing", pageType: "pricing" },
          ],
        },
      ],
    });

    expect(triggerWorkerCrawl).toHaveBeenCalledTimes(4);
    const delays = vi
      .mocked(triggerWorkerCrawl)
      .mock.calls.map((call) => call[0].delaySeconds);
    expect(delays).toEqual([0, 25, 50, 75]);
  });
});

describe("enrollDomainForUser (Custom URL and Deduplication Edge Cases)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects non-HTML resource URLs (e.g. PDF documents)", async () => {
    await expect(
      enrollDomainForUser({
        userId: "user-123",
        rawDomain: "https://example.com/whitepaper.pdf",
      }),
    ).rejects.toThrow("Cannot monitor .pdf static files");
  });

  it("deduplicates URLs with trailing slashes and marketing tracking params", async () => {
    vi.mocked(prisma.trackedDomain.count).mockResolvedValue(0);
    vi.mocked(prisma.domain.findUnique).mockResolvedValue(null);

    let createdPagesData: any[] = [];
    vi.mocked(prisma.domain.create).mockImplementation(({ data }: any) => {
      createdPagesData = data.pages.create;
      return Promise.resolve({
        id: "dom-linear",
        canonicalDomain: data.canonicalDomain,
        name: data.name,
        crawlStatus: "crawling",
        pages: data.pages.create.map((p: any) => ({
          ...p,
          id: `page-${p.url}`,
        })),
      }) as any;
    });

    const result = await enrollDomainForUser({
      userId: "user-123",
      rawDomain: "linear.app",
      selectedPages: [
        { url: "https://linear.app/pricing/", pageType: "pricing" },
        {
          url: "https://linear.app/pricing?utm_source=twitter&ref=hn",
          pageType: "pricing",
        },
      ],
      allDiscoveredPages: [
        { url: "https://linear.app/pricing", pageType: "pricing" },
        { url: "https://linear.app/pricing/", pageType: "pricing" },
      ],
    });

    expect(result.success).toBe(true);
    // Should deduplicate the two pricing URLs down to one canonical URL
    const pricingPages = createdPagesData.filter(
      (p) => p.url === "https://linear.app/pricing",
    );
    expect(pricingPages.length).toBe(1);
  });

  it("correctly enrolls a brand new domain with a deep custom URL", async () => {
    vi.mocked(prisma.trackedDomain.count).mockResolvedValue(0);
    vi.mocked(prisma.domain.findUnique).mockResolvedValue(null);

    let createdDomainData: any = null;
    vi.mocked(prisma.domain.create).mockImplementation(({ data }: any) => {
      createdDomainData = data;
      return Promise.resolve({
        id: "dom-new",
        canonicalDomain: data.canonicalDomain,
        name: data.name,
        crawlStatus: "crawling",
        pages: data.pages.create.map((p: any) => ({
          ...p,
          id: `page-${p.url}`,
        })),
      }) as any;
    });

    const result = await enrollDomainForUser({
      userId: "user-123",
      rawDomain: "https://newcompetitor.com/blog/strategic-announcement",
      selectedPages: [
        {
          url: "https://newcompetitor.com/blog/strategic-announcement",
          pageType: "custom",
        },
      ],
    });

    expect(result.success).toBe(true);
    expect(createdDomainData.canonicalDomain).toBe("newcompetitor.com");
    expect(
      createdDomainData.pages.create.some(
        (p: any) =>
          p.url === "https://newcompetitor.com/blog/strategic-announcement",
      ),
    ).toBe(true);
  });

  it("ensures fresh domain seeding auto-selects only recommended hub pages as active, while leaf/doc pages land strictly in catalog (isDiscovered: true)", async () => {
    vi.mocked(prisma.trackedDomain.count).mockResolvedValue(0);
    vi.mocked(prisma.domain.findUnique).mockResolvedValue(null);
    vi.mocked(triggerWorkerCrawl).mockClear();

    let createdDomainData: any = null;
    vi.mocked(prisma.domain.create).mockImplementation(({ data }: any) => {
      createdDomainData = data;
      return Promise.resolve({
        id: "dom-acme",
        canonicalDomain: data.canonicalDomain,
        name: data.name,
        crawlStatus: "crawling",
        pages: data.pages.create.map((p: any, idx: number) => ({
          ...p,
          id: `page-${idx}`,
        })),
      }) as any;
    });

    const allDiscoveredPages = [
      { url: "https://acmecorp.com", pageType: "homepage" },
      { url: "https://acmecorp.com/pricing", pageType: "pricing" },
      { url: "https://acmecorp.com/changelog", pageType: "changelog_hub" },
      {
        url: "https://acmecorp.com/releases/2021-04",
        pageType: "changelog_leaf",
      },
      {
        url: "https://acmecorp.com/releases/2022-08",
        pageType: "changelog_leaf",
      },
      {
        url: "https://acmecorp.com/docs/billing-and-plans",
        pageType: "content",
      },
      { url: "https://acmecorp.com/docs/getting-started", pageType: "content" },
    ];

    // Simulating user / modal passing recommended selections from classifier
    const selectedPages = [
      { url: "https://acmecorp.com", pageType: "homepage" },
      { url: "https://acmecorp.com/pricing", pageType: "pricing" },
      { url: "https://acmecorp.com/changelog", pageType: "changelog_hub" },
    ];

    const result = await enrollDomainForUser({
      userId: "user-123",
      rawDomain: "acmecorp.com",
      selectedPages,
      allDiscoveredPages,
    });

    expect(result.success).toBe(true);

    const pages = createdDomainData.pages.create;
    expect(pages.length).toBe(7);

    // Active pages (isDiscovered === false) MUST only be the 3 recommended hubs
    const activePages = pages.filter((p: any) => p.isDiscovered === false);
    expect(activePages.length).toBe(3);
    const activeUrls = activePages.map((p: any) => p.url);
    expect(activeUrls).toContain("https://acmecorp.com");
    expect(activeUrls).toContain("https://acmecorp.com/pricing");
    expect(activeUrls).toContain("https://acmecorp.com/changelog");

    // Catalog pages (isDiscovered === true) MUST contain all leaf and doc entries
    const catalogPages = pages.filter((p: any) => p.isDiscovered === true);
    expect(catalogPages.length).toBe(4);
    const catalogUrls = catalogPages.map((p: any) => p.url);
    expect(catalogUrls).toContain("https://acmecorp.com/releases/2021-04");
    expect(catalogUrls).toContain("https://acmecorp.com/releases/2022-08");
    expect(catalogUrls).toContain(
      "https://acmecorp.com/docs/billing-and-plans",
    );
    expect(catalogUrls).toContain("https://acmecorp.com/docs/getting-started");

    // Worker crawl must ONLY be triggered for the 3 active pages, never for catalog leaves/docs
    expect(triggerWorkerCrawl).toHaveBeenCalledTimes(3);
    const crawledUrls = vi
      .mocked(triggerWorkerCrawl)
      .mock.calls.map((call) => call[0].url);
    expect(crawledUrls).toEqual(
      expect.arrayContaining([
        "https://acmecorp.com",
        "https://acmecorp.com/pricing",
        "https://acmecorp.com/changelog",
      ]),
    );
    expect(crawledUrls).not.toContain("https://acmecorp.com/releases/2021-04");
    expect(crawledUrls).not.toContain(
      "https://acmecorp.com/docs/billing-and-plans",
    );
  });

  it("ensures fresh domain with no explicit selectedPages defaults to hub pages and isolates discovered leaves/docs in catalog", async () => {
    vi.mocked(prisma.trackedDomain.count).mockResolvedValue(0);
    vi.mocked(prisma.domain.findUnique).mockResolvedValue(null);
    vi.mocked(triggerWorkerCrawl).mockClear();

    let createdDomainData: any = null;
    vi.mocked(prisma.domain.create).mockImplementation(({ data }: any) => {
      createdDomainData = data;
      return Promise.resolve({
        id: "dom-acme",
        canonicalDomain: data.canonicalDomain,
        name: data.name,
        crawlStatus: "crawling",
        pages: data.pages.create.map((p: any, idx: number) => ({
          ...p,
          id: `page-${idx}`,
        })),
      }) as any;
    });

    const allDiscoveredPages = [
      { url: "https://acmecorp.com", pageType: "homepage" },
      { url: "https://acmecorp.com/pricing", pageType: "pricing" },
      { url: "https://acmecorp.com/changelog", pageType: "changelog_hub" },
      {
        url: "https://acmecorp.com/releases/2020-12",
        pageType: "changelog_leaf",
      },
      { url: "https://acmecorp.com/docs/api-reference", pageType: "content" },
    ];

    // Omit selectedPages and pages — rely on default enrollment resolution
    const result = await enrollDomainForUser({
      userId: "user-123",
      rawDomain: "acmecorp.com",
      allDiscoveredPages,
    });

    expect(result.success).toBe(true);

    const pages = createdDomainData.pages.create;
    expect(pages.length).toBe(5);

    const activePages = pages.filter((p: any) => p.isDiscovered === false);
    expect(activePages.length).toBe(3);
    expect(activePages.map((p: any) => p.url)).toEqual(
      expect.arrayContaining([
        "https://acmecorp.com",
        "https://acmecorp.com/pricing",
        "https://acmecorp.com/changelog",
      ]),
    );

    const catalogPages = pages.filter((p: any) => p.isDiscovered === true);
    expect(catalogPages.length).toBe(2);
    expect(catalogPages.map((p: any) => p.url)).toEqual(
      expect.arrayContaining([
        "https://acmecorp.com/releases/2020-12",
        "https://acmecorp.com/docs/api-reference",
      ]),
    );

    expect(triggerWorkerCrawl).toHaveBeenCalledTimes(3);
  });

  it("resets lastCrawlStatus to idle and lastError to null when re-enrolling an existing active surface (Item 10)", async () => {
    vi.mocked(prisma.trackedDomain.count).mockResolvedValue(1);
    vi.mocked(prisma.domain.findUnique).mockResolvedValue({
      id: "domain-10",
      canonicalDomain: "stripe.com",
      name: "Stripe",
      crawlStatus: "active",
      pages: [
        {
          id: "page-pricing",
          url: "https://stripe.com/pricing",
          pageType: "pricing",
          isDiscovered: false, // Already active surface
          lastCrawlStatus: "auth_required", // Stuck in old status
          snapshots: [],
        },
      ],
    } as any);

    vi.mocked(triggerWorkerCrawl).mockResolvedValue({ success: true } as any);

    const result = await enrollDomainForUser({
      userId: "user-1",
      rawDomain: "stripe.com",
      pages: [{ url: "https://stripe.com/pricing", pageType: "pricing" }],
    });

    expect(result.success).toBe(true);
    expect(result.initialCrawlDispatched).toBe(true);

    // Verify lastCrawlStatus was reset to idle
    expect(prisma.page.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "page-pricing" },
        data: expect.objectContaining({
          lastCrawlStatus: "idle",
        }),
      }),
    );
  });

  it("accurately reports initialCrawlDispatched: false when crawler worker dispatch fails (Item 1)", async () => {
    vi.mocked(prisma.trackedDomain.count).mockResolvedValue(0);
    vi.mocked(prisma.domain.findUnique).mockResolvedValue(null);

    let createdDomainId = "domain-fail-1";
    vi.mocked(prisma.domain.create).mockResolvedValue({
      id: createdDomainId,
      canonicalDomain: "newstartup.io",
      name: "Newstartup",
      crawlStatus: "crawling",
      pages: [
        {
          id: "page-1",
          url: "https://newstartup.io/pricing",
          pageType: "pricing",
          isDiscovered: false,
          snapshots: [],
        },
      ],
    } as any);

    // Simulate crawler worker failure (e.g. CF worker down or 503)
    vi.mocked(triggerWorkerCrawl).mockResolvedValue({
      success: false,
      error: "Crawler worker returned 503 Service Unavailable",
    } as any);

    const result = await enrollDomainForUser({
      userId: "user-1",
      rawDomain: "newstartup.io",
      pages: [{ url: "https://newstartup.io/pricing", pageType: "pricing" }],
    });

    expect(result.success).toBe(true);
    expect(result.initialCrawlDispatched).toBe(false);
    expect(result.message).toContain("queued for next scheduled hourly run");

    // Verify domain was stamped with deferred message
    expect(prisma.domain.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: createdDomainId },
        data: expect.objectContaining({
          lastError: expect.stringContaining("Initial crawl dispatch deferred"),
        }),
      }),
    );
  });
});
