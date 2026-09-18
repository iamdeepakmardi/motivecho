import { describe, it, expect, vi, beforeEach } from "vitest";
import { getCrawlerTelemetry } from "@/lib/services/monitoring";

describe("Crawler Telemetry & Health Monitoring", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("returns healthy status and complete telemetry object", async () => {
    // Mock global fetch for health check
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        status: "ok",
        service: "motivecho-crawler",
        timestamp: new Date().toISOString(),
      }),
    } as Response);

    const telemetry = await getCrawlerTelemetry("test-org");

    expect(telemetry).toBeDefined();
    expect(telemetry.status).toBe("healthy");
    expect(telemetry.service).toBe("motivecho-crawler");
    expect(telemetry.cronSchedule).toContain("Hourly");
    expect(telemetry.queuesActive).toBe(true);
    expect(typeof telemetry.activeRunners).toBe("number");
    expect(typeof telemetry.totalMonitored).toBe("number");
    expect(telemetry.workerHealthTimestamp).toBeDefined();
  });

  it("gracefully falls back when worker health endpoint times out or errors", async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error("Network timeout"));

    const telemetry = await getCrawlerTelemetry("test-org");

    expect(telemetry).toBeDefined();
    expect(["healthy", "degraded"]).toContain(telemetry.status);
    expect(telemetry.service).toBe("motivecho-crawler");
  });
});
