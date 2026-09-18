import { createSessionToken } from "../src/lib/auth/session";

process.env.SESSION_SECRET =
  "motivecho-production-jwt-secret-key-32-chars-long";

const TARGET_HOST =
  process.env.TEST_HOST || "https://motivecho.deepakmardi22.workers.dev";
const CUSTOM_DOMAIN = "https://motivecho.com";
const ADMIN_DOMAIN = "https://admin.motivecho.com";

async function main() {
  console.log(
    `\n🚀 RUNNING COMPREHENSIVE PRODUCTION TEST SUITE ON: ${TARGET_HOST}\n`,
  );

  // 1. Create a signed superadmin token
  const token = await createSessionToken({
    id: "user-superadmin-prod-test",
    orgId: "platform",
    email: "deepakmardi22@gmail.com",
    name: "Deepak Mardi (Superadmin)",
    role: "admin",
  });

  console.log(`🔑 Superadmin Token Generated: ${token.slice(0, 20)}...`);

  const headers = {
    Authorization: `Bearer ${token}`,
    Cookie: `motivecho_session=${token}`,
    "Content-Type": "application/json",
  };

  const results: {
    name: string;
    url: string;
    status: number;
    ok: boolean;
    data?: any;
  }[] = [];

  async function testEndpoint(
    name: string,
    path: string,
    method: string = "GET",
    body?: any,
    hostOverride?: string,
  ) {
    const base = hostOverride || TARGET_HOST;
    const url = `${base}${path}`;
    try {
      const res = await fetch(url, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
      });

      let json: any;
      const text = await res.text();
      try {
        json = JSON.parse(text);
      } catch {
        json = text.slice(0, 100);
      }

      const isSuccess = res.status >= 200 && res.status < 300;
      results.push({
        name,
        url,
        status: res.status,
        ok: isSuccess,
        data: json,
      });

      const icon = isSuccess ? "✅" : "❌";
      console.log(
        `${icon} [${method}] ${name} (${res.status}):`,
        typeof json === "object" ? JSON.stringify(json).slice(0, 120) : json,
      );
      return { status: res.status, ok: isSuccess, json };
    } catch (e: any) {
      results.push({ name, url, status: 0, ok: false, data: e.message });
      console.log(`❌ [${method}] ${name} FAILED:`, e.message);
      return { status: 0, ok: false, json: null };
    }
  }

  // A. Public & Root Health
  await testEndpoint("Public Health", "/api/health");
  await testEndpoint(
    "Landing Page motivecho.com",
    "/",
    "GET",
    undefined,
    CUSTOM_DOMAIN,
  );
  await testEndpoint(
    "Admin Subdomain admin.motivecho.com",
    "/admin/users",
    "GET",
    undefined,
    ADMIN_DOMAIN,
  );

  // B. Governance Superadmin Modules
  await testEndpoint("Tenants List", "/api/admin/tenants");
  await testEndpoint(
    "Tenant Patch Status/Tier",
    "/api/admin/tenants",
    "PATCH",
    {
      orgId: "demo-org",
      tier: "enterprise",
      status: "active",
      maxCompetitorsLimit: 50,
    },
  );
  await testEndpoint("Master Billing Ledger", "/api/admin/billing");
  await testEndpoint("Tiering Matrix GET", "/api/admin/tiering");
  await testEndpoint("Tiering Matrix Update", "/api/admin/tiering", "POST", {
    tiers: {
      starter: {
        id: "starter",
        name: "Starter Free",
        priceMonthly: 0,
        maxCompetitors: 3,
        maxPagesPerCompetitor: 3,
        allowedCrawlFrequencies: ["daily", "weekly"],
        aiModel: "heuristic",
        pdfExportEnabled: false,
        webhooksEnabled: false,
        headlessBrowserEnabled: false,
        prioritySupport: false,
      },
      pro: {
        id: "pro",
        name: "Pro Intelligence",
        priceMonthly: 49,
        maxCompetitors: 15,
        maxPagesPerCompetitor: 15,
        allowedCrawlFrequencies: ["hourly", "daily", "weekly"],
        aiModel: "gemini-2.0-flash",
        pdfExportEnabled: true,
        webhooksEnabled: true,
        headlessBrowserEnabled: true,
        prioritySupport: false,
      },
      enterprise: {
        id: "enterprise",
        name: "Enterprise Custom",
        priceMonthly: 199,
        maxCompetitors: -1,
        maxPagesPerCompetitor: 50,
        allowedCrawlFrequencies: ["15m", "hourly", "daily", "weekly"],
        aiModel: "gemini-1.5-pro",
        pdfExportEnabled: true,
        webhooksEnabled: true,
        headlessBrowserEnabled: true,
        prioritySupport: true,
      },
    },
  });
  await testEndpoint("Audit Trail Logs", "/api/admin/audit?limit=10");
  await testEndpoint("Platform Settings & Probes", "/api/admin/settings");

  // C. Engine Room Ops Modules
  await testEndpoint("Ops Queues Metrics", "/api/admin/ops/queues");
  await testEndpoint("Ops Crawler Fleet Status", "/api/admin/ops/crawler");
  await testEndpoint("Ops AI Gateway Models", "/api/admin/ops/ai");
  await testEndpoint("Ops AI Model Switch", "/api/admin/ops/ai", "POST", {
    action: "switch_model",
    model: "gemini-2.0-flash",
  });
  await testEndpoint("Ops Ad-hoc Crawl Run", "/api/admin/ops/scans", "POST", {
    action: "retry",
    competitorId: "stripe",
    url: "https://stripe.com/pricing",
  });
  await testEndpoint("Ops Redis Cache Status", "/api/admin/ops/redis");
  await testEndpoint("Ops Redis Flush Keys", "/api/admin/ops/redis", "POST", {
    action: "flush_cache",
    pattern: "cache:*",
  });
  await testEndpoint("Ops Resend Email Logs", "/api/admin/ops/email");
  await testEndpoint("Ops Send Test Email", "/api/admin/ops/email", "POST", {
    action: "send_test",
    to: "deepakmardi22@gmail.com",
  });

  // Summary
  console.log("\n==========================================");
  console.log("             TEST SUMMARY                 ");
  console.log("==========================================");
  const passed = results.filter((r) => r.ok).length;
  const failed = results.filter((r) => !r.ok).length;
  console.log(
    `Total: ${results.length} | Passed: ${passed} | Failed: ${failed}`,
  );
  if (failed > 0) {
    console.log("Failed tests:");
    results
      .filter((r) => !r.ok)
      .forEach((r) => console.log(` - ${r.name} (${r.status}): ${r.url}`));
  }
}

main().catch(console.error);
