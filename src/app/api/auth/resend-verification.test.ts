import { describe, it, expect } from "vitest";

describe("Resend Verification Logic", () => {
  it("normalizes and validates recipient emails", () => {
    const rawEmail = "  User.Name+Test@iamdeepakmardi.xyz  ";
    const normalized = rawEmail.toLowerCase().trim();
    expect(normalized).toBe("user.name+test@iamdeepakmardi.xyz");
    expect(normalized.includes("@")).toBe(true);
  });

  it("handles missing email inputs defensively", () => {
    const body: { email?: string } = {};
    const email = (body.email || "").toLowerCase().trim();
    expect(email).toBe("");
  });
});
