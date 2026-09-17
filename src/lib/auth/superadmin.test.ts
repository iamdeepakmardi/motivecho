import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { isSuperAdminUser } from "./server";

describe("Platform Superadmin RBAC & Secret Resolution", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("identifies user configured in SUPERADMIN_EMAIL secret", () => {
    process.env.SUPERADMIN_EMAIL = "superadmin@motivecho.com";
    delete process.env.SUPERADMIN_EMAILS;

    expect(
      isSuperAdminUser({ email: "superadmin@motivecho.com", role: "user" }),
    ).toBe(true);
    expect(
      isSuperAdminUser({ email: "SUPERADMIN@motivecho.com", role: "viewer" }),
    ).toBe(true);
    expect(
      isSuperAdminUser({ email: "other@motivecho.com", role: "admin" }),
    ).toBe(false);
  });

  it("identifies users in comma-separated SUPERADMIN_EMAILS", () => {
    process.env.SUPERADMIN_EMAILS = "founder@motivecho.com,ops@motivecho.com";
    delete process.env.SUPERADMIN_EMAIL;

    expect(isSuperAdminUser({ email: "founder@motivecho.com" })).toBe(true);
    expect(isSuperAdminUser({ email: "ops@motivecho.com" })).toBe(true);
    expect(isSuperAdminUser({ email: "attacker@motivecho.com" })).toBe(false);
  });

  it("combines SUPERADMIN_EMAIL and SUPERADMIN_EMAILS seamlessly", () => {
    process.env.SUPERADMIN_EMAIL = "root@motivecho.com";
    process.env.SUPERADMIN_EMAILS = "secondary@motivecho.com";

    expect(isSuperAdminUser({ email: "root@motivecho.com" })).toBe(true);
    expect(isSuperAdminUser({ email: "secondary@motivecho.com" })).toBe(true);
    expect(isSuperAdminUser({ email: "other@motivecho.com" })).toBe(false);
  });

  it("denies access to tenant owner who is not in superadmin list in production", () => {
    (process.env as any).NODE_ENV = "production";
    process.env.SUPERADMIN_EMAIL = "root@motivecho.com";

    // Tenant owner has role "admin" in database, but is not a platform superadmin
    expect(
      isSuperAdminUser({ email: "customer-owner@acme.corp", role: "admin" }),
    ).toBe(false);
  });

  it("denies access when no superadmin emails are configured in production (no hardcoded fallback)", () => {
    (process.env as any).NODE_ENV = "production";
    delete process.env.SUPERADMIN_EMAIL;
    delete process.env.SUPERADMIN_EMAILS;
    delete process.env.ADMIN_EMAILS;

    expect(
      isSuperAdminUser({ email: "deepak@iamdeepakmardi.xyz", role: "admin" }),
    ).toBe(false);
    expect(
      isSuperAdminUser({ email: "admin@motivecho.com", role: "admin" }),
    ).toBe(false);
  });
});
