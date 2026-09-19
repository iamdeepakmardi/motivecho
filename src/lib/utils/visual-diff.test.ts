import { describe, it, expect } from "vitest";
import { colorDelta } from "./visual-diff";

describe("visual-diff colorDelta", () => {
  it("returns 0 for identical pixels", () => {
    const delta = colorDelta(100, 150, 200, 255, 100, 150, 200, 255, 0.1);
    expect(delta).toBe(0);
  });

  it("returns non-zero for completely different colors beyond threshold", () => {
    // Pure black vs pure white
    const delta = colorDelta(0, 0, 0, 255, 255, 255, 255, 255, 0.1);
    expect(delta).not.toBe(0);
  });

  it("handles alpha blending against white background", () => {
    // Semi-transparent pixel
    const delta = colorDelta(0, 0, 0, 0, 255, 255, 255, 255, 0.1);
    // Fully transparent pixel blends to white, so compared to white it should be 0
    expect(delta).toBe(0);
  });
});
