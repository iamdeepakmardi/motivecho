import { describe, it, expect, vi, beforeEach } from "vitest";
import { getUserProfile } from "./server";
import { prisma } from "@/lib/prisma";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      upsert: vi.fn(),
      update: vi.fn(),
    },
  },
}));

describe("getUserProfile Pre-Launch Hardening", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates new users with free plan and subscriptionStatus none", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(null);
    vi.mocked(prisma.user.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.user.upsert).mockResolvedValue({
      id: "user-new",
      email: "new@example.com",
      name: "New User",
      plan: "free",
      subscriptionStatus: "none",
      dodoCustomerId: null,
      dodoSubscriptionId: null,
      currentPeriodEnd: null,
      cancelAtPeriodEnd: false,
      webhookUrl: null,
      emailAlertsEnabled: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as any);

    const profile = await getUserProfile(
      "user-new",
      "new@example.com",
      "New User",
    );

    expect(profile.plan).toBe("free");
    expect(profile.subscriptionStatus).toBe("none");
    expect(prisma.user.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          plan: "free",
          subscriptionStatus: "none",
        }),
      }),
    );
  });

  it("throws loudly on database errors without falling back to a silent pro mock", async () => {
    vi.mocked(prisma.user.findUnique).mockRejectedValue(
      new Error("FATAL: Connection pool exhausted (max connections reached)"),
    );

    await expect(getUserProfile("user-err", "err@example.com")).rejects.toThrow(
      "Database connectivity error: Unable to load user profile",
    );
  });
});
