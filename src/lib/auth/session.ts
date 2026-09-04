/**
 * Session Token & Cookie Utility using Web Crypto API (HMAC-SHA256)
 * Compatible with Edge runtime, Cloudflare Workers, and Node.js.
 */

export interface SessionUser {
  id: string;
  orgId: string;
  email: string;
  name: string;
  role: "admin" | "user" | "viewer";
  tokenVersion?: number;
}

export interface SessionPayload extends SessionUser {
  exp: number; // UNIX timestamp in milliseconds
  iat: number;
}

import { getSessionSecret } from "./secret";

export const SESSION_COOKIE_NAME = "competitor_radar_session";

function getSecret(): string {
  return getSessionSecret();
}

/** Get CryptoKey for HMAC-SHA256 signing */
async function getSigningKey(): Promise<CryptoKey> {
  const enc = new TextEncoder();
  return crypto.subtle.importKey(
    "raw",
    enc.encode(getSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

/** Base64url encode helper */
function base64UrlEncode(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

/** Base64url decode helper */
function base64UrlDecode(str: string): string {
  let base64 = str.replace(/-/g, "+").replace(/_/g, "/");
  while (base64.length % 4) {
    base64 += "=";
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Creates a signed JWT-like session token
 */
export async function createSessionToken(
  user: SessionUser,
  expiresInSeconds: number = 7 * 24 * 60 * 60, // 7 days default
): Promise<string> {
  const now = Date.now();
  const payload: SessionPayload = {
    ...user,
    iat: now,
    exp: now + expiresInSeconds * 1000,
  };

  const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const dataToSign = `${header}.${encodedPayload}`;

  const key = await getSigningKey();
  const signatureBuffer = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(dataToSign),
  );

  let binarySig = "";
  const sigBytes = new Uint8Array(signatureBuffer);
  for (let i = 0; i < sigBytes.length; i++) {
    binarySig += String.fromCharCode(sigBytes[i]);
  }
  const encodedSignature = btoa(binarySig)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  return `${dataToSign}.${encodedSignature}`;
}

/**
 * Verifies a signed session token and returns the payload if valid
 */
export async function verifySessionToken(
  token: string,
): Promise<SessionPayload | null> {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    const [header, encodedPayload, signature] = parts;
    const dataToVerify = `${header}.${encodedPayload}`;

    // Convert signature back to buffer
    let base64Sig = signature.replace(/-/g, "+").replace(/_/g, "/");
    while (base64Sig.length % 4) {
      base64Sig += "=";
    }
    const binarySig = atob(base64Sig);
    const sigBytes = new Uint8Array(binarySig.length);
    for (let i = 0; i < binarySig.length; i++) {
      sigBytes[i] = binarySig.charCodeAt(i);
    }

    const key = await getSigningKey();
    const isValid = await crypto.subtle.verify(
      "HMAC",
      key,
      sigBytes,
      new TextEncoder().encode(dataToVerify),
    );

    if (!isValid) return null;

    const payload = JSON.parse(
      base64UrlDecode(encodedPayload),
    ) as SessionPayload;

    if (payload.exp && Date.now() > payload.exp) {
      return null; // Expired
    }

    return payload;
  } catch {
    return null;
  }
}

/** Standard Cookie options for session cookie */
export function getSessionCookieOptions(
  expiresInSeconds = 7 * 24 * 60 * 60,
  requestHost?: string,
) {
  let cookieDomain: string | undefined = process.env.COOKIE_DOMAIN;

  if (!cookieDomain && process.env.NODE_ENV === "production") {
    const hostToCheck = requestHost || process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || "";
    if (hostToCheck.includes("motivecho.com")) {
      cookieDomain = ".motivecho.com";
    }
  }

  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    domain: cookieDomain || undefined,
    maxAge: expiresInSeconds,
  };
}
