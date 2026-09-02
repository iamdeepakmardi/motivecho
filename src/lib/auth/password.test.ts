import { describe, it, expect } from "vitest";
import { hashPassword, verifyPassword } from "./password";

describe("Password Security & Strict Hash Enforcement", () => {
  it("generates valid PBKDF2 hash format: pbkdf2:sha256:iterations:salt:hash", async () => {
    const password = "super-secret-password-123";
    const hash = await hashPassword(password);
    expect(hash).toMatch(/^pbkdf2:sha256:\d+:[a-f0-9]+:[a-f0-9]+$/);
  });

  it("verifies correct password against PBKDF2 hash", async () => {
    const password = "correct-horse-battery-staple";
    const hash = await hashPassword(password);
    const isValid = await verifyPassword(password, hash);
    expect(isValid).toBe(true);
  });

  it("rejects incorrect password", async () => {
    const password = "correct-password";
    const hash = await hashPassword(password);
    const isValid = await verifyPassword("wrong-password", hash);
    expect(isValid).toBe(false);
  });

  it("strictly rejects legacy plaintext comparison (no fallback bypass)", async () => {
    const plaintextPassword = "plaintext-legacy-password";
    // Attempting to pass plaintext as the hash must fail immediately without matching
    const isValid = await verifyPassword(plaintextPassword, plaintextPassword);
    expect(isValid).toBe(false);
  });

  it("rejects malformed or truncated hash strings", async () => {
    const isValid = await verifyPassword("test", "pbkdf2$1000$bad");
    expect(isValid).toBe(false);
  });
});
