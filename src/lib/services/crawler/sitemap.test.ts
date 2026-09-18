import { describe, it, expect } from "vitest";
import { discoverCompetitorRoutes } from "./sitemap";

describe("Sitemap & Route Discovery", () => {
  it("includes root homepage by default with priority 100", async () => {
    const routes = await discoverCompetitorRoutes("example.com", 5);
    const root = routes.find((r) => r.path === "/");
    expect(root).toBeDefined();
    expect(root?.pageType).toBe("homepage");
    expect(root?.priority).toBe(100);
  });
});
