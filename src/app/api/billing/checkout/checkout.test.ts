import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "./route";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { createProCheckoutSession } from "@/lib/payments/dodo";

vi.mock("@/lib/supabase/server", () => ({
  getAuthenticatedUser: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
    },
  },
}));

vi.mock("@/lib/payments/dodo", () => ({
  createProCheckoutSession: vi.fn(),
}));

describe("POST /api/billing/checkout (Return URL & Checkout Routing)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 if caller is not authenticated", async () => {
    vi.mocked(getAuthenticatedUser).mockResolvedValue(null);

    const req = new Request("http://localhost:3000/api/billing/checkout", {
      method: "POST",
    });
    const res = await POST(req);

    expect(res.status).toBe(401);
  });

  it("forwards explicit returnUrl from request body to createProCheckoutSession", async () => {
    vi.mocked(getAuthenticatedUser).mockResolvedValue({
      id: "usr-123",
      email: "founder@example.com",
    } as any);

    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      id: "usr-123",
      email: "founder@example.com",
      name: "Founder",
    } as any);

    vi.mocked(createProCheckoutSession).mockResolvedValue({
      checkoutUrl: "https://test.dodopayments.com/buy/session_123",
      sessionId: "session_123",
    });

    const expectedReturnUrl =
      "http://localhost:3000/app/overview?billing_success=true";

    const req = new Request("http://localhost:3000/api/billing/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ returnUrl: expectedReturnUrl }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);

    const json = await res.json();
    expect(json.checkoutUrl).toBe(
      "https://test.dodopayments.com/buy/session_123",
    );

    expect(createProCheckoutSession).toHaveBeenCalledWith({
      userId: "usr-123",
      userEmail: "founder@example.com",
      userName: "Founder",
      returnUrl: expectedReturnUrl,
      billingInterval: "month",
    });
  });

  it("handles missing returnUrl by leaving it undefined so dodo.ts applies default overview URL", async () => {
    vi.mocked(getAuthenticatedUser).mockResolvedValue({
      id: "usr-123",
      email: "founder@example.com",
    } as any);

    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      id: "usr-123",
      email: "founder@example.com",
      name: null,
    } as any);

    vi.mocked(createProCheckoutSession).mockResolvedValue({
      checkoutUrl: "https://test.dodopayments.com/buy/session_456",
      sessionId: "session_456",
    });

    const req = new Request("http://localhost:3000/api/billing/checkout", {
      method: "POST",
    });

    const res = await POST(req);
    expect(res.status).toBe(200);

    expect(createProCheckoutSession).toHaveBeenCalledWith({
      userId: "usr-123",
      userEmail: "founder@example.com",
      userName: undefined,
      returnUrl: undefined,
      billingInterval: "month",
    });
  });
});
