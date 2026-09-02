import { describe, it, expect } from "vitest";
import { generateUnsubscribeToken, verifyUnsubscribeToken } from "./resend";

describe("Email Unsubscribe Token (RFC 8058 & CAN-SPAM)", () => {
  it("generates a valid signed token for an email", () => {
    const email = "subscriber@example.com";
    const token = generateUnsubscribeToken(email);
    expect(token).toBeTruthy();
    expect(token.includes(".")).toBe(true);
  });

  it("verifies and extracts the email from a valid token", () => {
    const email = "subscriber@example.com";
    const token = generateUnsubscribeToken(email);
    const verified = verifyUnsubscribeToken(token);
    expect(verified).toBe(email);
  });

  it("handles uppercase and whitespace email normalization", () => {
    const email = "  Subscriber.Admin@Example.COM  ";
    const token = generateUnsubscribeToken(email);
    const verified = verifyUnsubscribeToken(token);
    expect(verified).toBe("subscriber.admin@example.com");
  });

  it("rejects tampered or forged tokens", () => {
    const token = generateUnsubscribeToken("user@example.com");
    const [encodedEmail, signature] = token.split(".");
    // Tamper with the email payload
    const tamperedPayload =
      Buffer.from("admin@example.com").toString("base64url");
    const tamperedToken = `${tamperedPayload}.${signature}`;

    const verified = verifyUnsubscribeToken(tamperedToken);
    expect(verified).toBeNull();
  });

  it("rejects malformed tokens without period separator", () => {
    expect(verifyUnsubscribeToken("invalid-token-without-dot")).toBeNull();
    expect(verifyUnsubscribeToken("")).toBeNull();
  });
});
