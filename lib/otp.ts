// lib/otp.ts
//
// Login OTP: generation, hashing, and verification. The raw 6-digit
// code is never stored or logged anywhere — only an HMAC-SHA256 hash
// (keyed by APP_ENCRYPTION_KEY, the same secret .env.example already
// reserves for "encrypting a sensitive field at rest") ever touches the
// database, in admin_otp_codes.
//
// Server-only: pulls in `node:crypto` and reads a server-only env var.
//
// Since 24 Dec 2026 the live code is also kept encrypted for its lifetime
// (encryptOtp/decryptOtp: AES-256-GCM, key derived from the same secret,
// bound to the account), so "Send the code again" can re-send the same
// code instead of a new one: one valid code at a time, and a delayed
// email still works. The ciphertext is deleted with the row.

import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes, randomInt, timingSafeEqual } from "crypto";

const OTP_LENGTH = 6;
// 10 minutes: the longest NIST SP 800-63B allows for an emailed code, and
// enough to survive a short delivery delay (5 minutes until 24 Dec 2026).
export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;

function otpSecret(): string {
  const secret = process.env.APP_ENCRYPTION_KEY;
  if (!secret) {
    throw new Error(
      "APP_ENCRYPTION_KEY is not set — required to hash OTP codes. Generate one with: node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\""
    );
  }
  return secret;
}

export function generateOtp(): string {
  // randomInt is cryptographically secure (backed by the OS CSPRNG),
  // unlike Math.random(). Zero-padded so e.g. 42 renders as "000042",
  // not a 2-digit code.
  return String(randomInt(0, 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, "0");
}

export function hashOtp(code: string): string {
  return createHmac("sha256", otpSecret()).update(code).digest("hex");
}

export function verifyOtpHash(code: string, hash: string): boolean {
  const expected = Buffer.from(hashOtp(code), "hex");
  const actual = Buffer.from(hash, "hex");
  // Constant-time comparison — a plain `===` would let an attacker
  // infer correct prefix bytes from response-time differences.
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

const CIPHER = "aes-256-gcm";
const IV_BYTES = 12;
const TAG_BYTES = 16;

function resendKey(): Buffer {
  return Buffer.from(hkdfSync("sha256", otpSecret(), "", "admin-otp-resend-v1", 32));
}

/** "v1.<iv>.<tag>.<ciphertext>" (base64url), bound to the account so a row can't be replayed for another one. */
export function encryptOtp(code: string, userId: string): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(CIPHER, resendKey(), iv, { authTagLength: TAG_BYTES });
  cipher.setAAD(Buffer.from(userId));
  const encrypted = Buffer.concat([cipher.update(code, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), encrypted.toString("base64url")].join(".");
}

/** The code, or null if the value is missing, tampered with, for another account or under another key. */
export function decryptOtp(value: string | null | undefined, userId: string): string | null {
  if (!value) return null;
  const [version, iv, tag, data] = value.split(".");
  if (version !== "v1" || !iv || !tag || !data) return null;
  try {
    const decipher = createDecipheriv(CIPHER, resendKey(), Buffer.from(iv, "base64url"), { authTagLength: TAG_BYTES });
    decipher.setAAD(Buffer.from(userId));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    const code = Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
    return /^\d{6}$/.test(code) ? code : null;
  } catch {
    return null;
  }
}
