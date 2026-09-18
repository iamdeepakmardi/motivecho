import { describe, it, expect } from "vitest";

describe("Team Seat Tier Limits", () => {
  function checkSeatLimit(tier: string, currentMembersCount: number): {
    allowed: boolean;
    maxSeats: number;
    error?: string;
  } {
    const normalizedTier = tier.toLowerCase();
    const maxSeats = normalizedTier === "pro" ? 10 : 1;

    if (currentMembersCount >= maxSeats) {
      return {
        allowed: false,
        maxSeats,
        error:
          normalizedTier === "free" || normalizedTier === "scout"
            ? "The Free (Scout) plan is limited to 1 user seat. Upgrade to Radar Pro to invite team members."
            : `Your workspace has reached the limit of ${maxSeats} seats for the ${tier.toUpperCase()} plan. Contact Enterprise sales for custom team expansion.`,
      };
    }

    return { allowed: true, maxSeats };
  }

  it("blocks inviting additional members on Free (Scout) tier when 1 seat is taken", () => {
    const res = checkSeatLimit("free", 1);
    expect(res.allowed).toBe(false);
    expect(res.maxSeats).toBe(1);
    expect(res.error).toContain("Upgrade to Radar Pro");
  });

  it("allows inviting on Pro tier when below 10 seats", () => {
    const res = checkSeatLimit("pro", 1);
    expect(res.allowed).toBe(true);
    expect(res.maxSeats).toBe(10);
  });

  it("blocks inviting on Pro tier when 10 seats are reached", () => {
    const res = checkSeatLimit("pro", 10);
    expect(res.allowed).toBe(false);
    expect(res.maxSeats).toBe(10);
    expect(res.error).toContain("Contact Enterprise sales");
  });
});
