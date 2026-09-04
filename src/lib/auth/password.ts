/**
 * Cryptographic password hashing and verification using Web Crypto API (PBKDF2-SHA256).
 * 100% compatible with Edge runtime, Cloudflare Workers, and Node.js with zero external dependencies.
 */

// Calibrated for Cloudflare Workers 10ms CPU limit (10,000 iterations = ~3.5ms CPU)
const PBKDF2_ITERATIONS = 10000;
const KEY_LENGTH_BYTES = 32; // 256-bit hash
const SALT_LENGTH_BYTES = 16; // 128-bit salt

/** Helper to convert ArrayBuffer to Hex string */
function bufferToHex(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Helper to convert Hex string to Uint8Array */
function hexToBuffer(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.substring(i, i + 2), 16);
  }
  return bytes;
}

/**
 * Hashes a plaintext password using PBKDF2-SHA256 with a random salt.
 * Returns formatted string: "pbkdf2:sha256:<iterations>:<saltHex>:<hashHex>"
 */
export async function hashPassword(password: string): Promise<string> {
  const enc = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(SALT_LENGTH_BYTES));

  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    { name: "PBKDF2" },
    false,
    ["deriveBits"],
  );

  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: salt as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    keyMaterial,
    KEY_LENGTH_BYTES * 8,
  );

  const saltHex = bufferToHex(salt.buffer);
  const hashHex = bufferToHex(derivedBits);

  return `pbkdf2:sha256:${PBKDF2_ITERATIONS}:${saltHex}:${hashHex}`;
}

/**
 * Checks if a stored password hash was created with a legacy or higher iteration count,
 * indicating it should be rehashed with the modern edge-optimized iteration count.
 */
export function needsRehash(storedHash: string): boolean {
  if (!storedHash) return false;
  const parts = storedHash.split(":");
  if (parts.length !== 5 || parts[0] !== "pbkdf2") return false;
  const iterations = parseInt(parts[2], 10);
  return iterations > PBKDF2_ITERATIONS;
}

/**
 * Verifies a plaintext password against a stored PBKDF2 hash.
 */
export async function verifyPassword(
  password: string,
  storedHash: string,
): Promise<boolean> {
  try {
    if (!storedHash || !password) return false;

    const parts = storedHash.split(":");
    if (parts.length !== 5 || parts[0] !== "pbkdf2" || parts[1] !== "sha256") {
      // Reject any non-conforming or non-PBKDF2 hash immediately
      return false;
    }

    const iterations = parseInt(parts[2], 10);
    const salt = hexToBuffer(parts[3]);
    const expectedHashHex = parts[4];

    const enc = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
      "raw",
      enc.encode(password),
      { name: "PBKDF2" },
      false,
      ["deriveBits"],
    );

    const derivedBits = await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        salt: salt as BufferSource,
        iterations,
        hash: "SHA-256",
      },
      keyMaterial,
      KEY_LENGTH_BYTES * 8,
    );

    const computedHashHex = bufferToHex(derivedBits);

    // Constant-time string comparison
    if (computedHashHex.length !== expectedHashHex.length) return false;
    let result = 0;
    for (let i = 0; i < computedHashHex.length; i++) {
      result |= computedHashHex.charCodeAt(i) ^ expectedHashHex.charCodeAt(i);
    }
    return result === 0;
  } catch {
    return false;
  }
}
