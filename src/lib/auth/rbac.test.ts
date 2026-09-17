import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { isSuperAdminUser } from "./server";

describe("RBAC Authorization Decoupling", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("identifies configured superadmin email regardless of tenant role", () => {
    process.env.SUPERADMIN_EMAILS =
      "deepak@iamdeepakmardi.xyz,admin@motivecho.com";
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";

    expect(
      isSuperAdminUser({ email: "deepak@iamdeepakmardi.xyz", role: "user" }),
    ).toBe(true);
    expect(
      isSuperAdminUser({ email: "admin@motivecho.com", role: "admin" }),
    ).toBe(true);
    expect(isSuperAdminUser({ email: "DEEPAK@iamdeepakmardi.xyz" })).toBe(true);
  });

  it("denies platform superadmin access to tenant admin who is not in superadmin list in production", () => {
    process.env.SUPERADMIN_EMAILS = "deepak@iamdeepakmardi.xyz";
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";

    // Tenant owner who signed up and has workspace role 'admin'
    const tenantOwner = { email: "owner@acmecorp.com", role: "admin" };
    expect(isSuperAdminUser(tenantOwner)).toBe(false);

    // Regular tenant member
    const tenantMember = { email: "member@acmecorp.com", role: "user" };
    expect(isSuperAdminUser(tenantMember)).toBe(false);
  });

  it("denies access when superadmin environment variables are unset in production", () => {
    delete process.env.SUPERADMIN_EMAIL;
    delete process.env.SUPERADMIN_EMAILS;
    delete process.env.ADMIN_EMAILS;
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";

    expect(isSuperAdminUser({ email: "deepak@iamdeepakmardi.xyz" })).toBe(
      false,
    );
    expect(isSuperAdminUser({ email: "random@user.com", role: "admin" })).toBe(
      false,
    );
  });
});
