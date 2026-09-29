import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "./route";
import { prisma } from "@/lib/prisma";
import { verifyDodoWebhook } from "@/lib/payments/dodo";

vi.mock("@/lib/payments/dodo", () => ({
  verifyDodoWebhook: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    webhookEvent: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    trackedPage: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    page: {
      update: vi.fn(),
    },
  },
}));

describe("POST /api/webhook/dodo (Payment Delinquency & Idempotency)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  function createRequest(body: any, headers?: Record<string, string>) {
    return new Request("http://localhost:3000/api/webhook/dodo", {
      method: "POST",
      headers: {
        "webhook-id": "msg_test_123",
        "webhook-signature": "v1,signature",
        "webhook-timestamp": `${Math.floor(Date.now() / 1000)}`,
        "content-type": "application/json",
        ...headers,
      },
      body: JSON.stringify(body),
    });
  }

  it("handles payment.failed by setting user subscriptionStatus to past_due", async () => {
    vi.mocked(verifyDodoWebhook).mockReturnValue({
      type: "payment.failed",
      data: {
        metadata: { userId: "user-delinquent-1" },
      },
    });

    vi.mocked(prisma.webhookEvent.findUnique).mockResolvedValue(null);
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      id: "user-delinquent-1",
      plan: "pro",
      subscriptionStatus: "active",
      updatedAt: new Date(Date.now() - 60000),
    } as any);

    const req = createRequest({});
    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.received).toBe(true);
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: "user-delinquent-1" },
      data: { subscriptionStatus: "past_due" },
    });
  });

  it("handles subscription.on_hold by setting user subscriptionStatus to past_due", async () => {
    vi.mocked(verifyDodoWebhook).mockReturnValue({
      type: "subscription.on_hold",
      data: {
        metadata: { userId: "user-on-hold-2" },
      },
    });

    vi.mocked(prisma.webhookEvent.findUnique).mockResolvedValue(null);
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      id: "user-on-hold-2",
      plan: "pro",
      subscriptionStatus: "active",
      updatedAt: new Date(Date.now() - 60000),
    } as any);

    const req = createRequest({});
    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.received).toBe(true);
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: "user-on-hold-2" },
      data: { subscriptionStatus: "past_due" },
    });
  });

  it("handles subscription.paused by setting subscriptionStatus to paused", async () => {
    vi.mocked(verifyDodoWebhook).mockReturnValue({
      type: "subscription.paused",
      data: {
        metadata: { userId: "user-paused-3" },
      },
    });

    vi.mocked(prisma.webhookEvent.findUnique).mockResolvedValue(null);
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      id: "user-paused-3",
      plan: "pro",
      subscriptionStatus: "active",
      updatedAt: new Date(Date.now() - 60000),
    } as any);

    const req = createRequest({});
    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.received).toBe(true);
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: "user-paused-3" },
      data: { subscriptionStatus: "paused" },
    });
  });

  it("deduplicates already processed webhook IDs", async () => {
    vi.mocked(verifyDodoWebhook).mockReturnValue({
      type: "subscription.active",
      data: {},
    });

    vi.mocked(prisma.webhookEvent.findUnique).mockResolvedValue({
      id: "msg_test_123",
      eventType: "subscription.active",
      payload: {},
      createdAt: new Date(),
    } as any);

    const req = createRequest({});
    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.deduplicated).toBe(true);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it("ignores stale downgrade events if user state was updated after the event timestamp", async () => {
    const oldTimestamp = Date.now() - 300000; // 5 minutes ago
    vi.mocked(verifyDodoWebhook).mockReturnValue({
      type: "payment.failed",
      data: {
        created_at: new Date(oldTimestamp).toISOString(),
        metadata: { userId: "user-active-now" },
      },
    });

    vi.mocked(prisma.webhookEvent.findUnique).mockResolvedValue(null);
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      id: "user-active-now",
      plan: "pro",
      subscriptionStatus: "active",
      // User was reactivated 1 minute ago (newer than the 5-min old failure event)
      updatedAt: new Date(Date.now() - 60000),
    } as any);

    const req = createRequest({});
    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.staleIgnored).toBe(true);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it("handles subscription.renewed by updating currentPeriodEnd and keeping user Pro", async () => {
    const nextBillingDate = "2026-11-23T21:19:51.409Z";
    vi.mocked(verifyDodoWebhook).mockReturnValue({
      type: "subscription.renewed",
      data: {
        next_billing_date: nextBillingDate,
        metadata: { userId: "user-renewed-1" },
        subscription_id: "sub_123",
        customer: { customer_id: "cus_123" },
      },
    });

    vi.mocked(prisma.webhookEvent.findUnique).mockResolvedValue(null);
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      id: "user-renewed-1",
      plan: "pro",
      subscriptionStatus: "active",
      updatedAt: new Date(Date.now() - 60000),
    } as any);

    const req = createRequest({});
    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.received).toBe(true);
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: "user-renewed-1" },
      data: {
        plan: "pro",
        subscriptionStatus: "active",
        dodoCustomerId: "cus_123",
        dodoSubscriptionId: "sub_123",
        currentPeriodEnd: new Date(nextBillingDate),
        cancelAtPeriodEnd: false,
      },
    });
  });

  it("handles subscription.updated with active status", async () => {
    const nextBillingDate = "2026-10-23T21:19:51.409Z";
    vi.mocked(verifyDodoWebhook).mockReturnValue({
      type: "subscription.updated",
      data: {
        status: "active",
        cancel_at_next_billing_date: false,
        next_billing_date: nextBillingDate,
        metadata: { userId: "user-updated-1" },
        subscription_id: "sub_456",
        customer: { customer_id: "cus_456" },
      },
    });

    vi.mocked(prisma.webhookEvent.findUnique).mockResolvedValue(null);
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      id: "user-updated-1",
      plan: "free",
      subscriptionStatus: "active",
      updatedAt: new Date(Date.now() - 60000),
    } as any);

    const req = createRequest({});
    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.received).toBe(true);
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: "user-updated-1" },
      data: {
        plan: "pro",
        subscriptionStatus: "active",
        cancelAtPeriodEnd: false,
        currentPeriodEnd: new Date(nextBillingDate),
        dodoCustomerId: "cus_456",
        dodoSubscriptionId: "sub_456",
      },
    });
  });
});
