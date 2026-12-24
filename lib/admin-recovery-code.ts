// lib/admin-recovery-code.ts
//
// Owner-issued admin recovery codes: the way back in when the login-code
// email can't be delivered (Brevo down, misconfigured, or an inbox that
// isn't receiving), without switching 2FA off. Pure helpers shared by the
// owner's script (scripts/issue-admin-recovery-code.ts) and the server
// (lib/otp-login.ts). No I/O, no environment.
//
// A code is 20 characters of Crockford base32 (no I, L, O or U), shown as
// four groups of five: 100 random bits, so it can't be guessed, and a
// plain SHA-256 is a sound way to store it (no key or slow hash needed,
// unlike a 6-digit code). Only the hash ever reaches the database.
//
// What still protects the account: the admin's password (step one), and
// for the code itself, whoever issues it needs write access to the
// production database through the owner's own Supabase account. Each
// code is single-use, works for one admin account, and expires (30
// minutes by default, never more than 24 hours). Issuing and using one is
// recorded by a database trigger (supabase/migrations/
// 20261224000000_admin_login_resilience.sql).

import { createHash, randomInt } from "crypto";

const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // Crockford base32
const GROUPS = 4;
const GROUP_LENGTH = 5;
export const RECOVERY_CODE_LENGTH = GROUPS * GROUP_LENGTH;

export const RECOVERY_DEFAULT_MINUTES = 30;
export const RECOVERY_MIN_MINUTES = 5;
export const RECOVERY_MAX_MINUTES = 24 * 60;
/** Wrong recovery codes allowed per account per window before it's refused for a while. */
export const RECOVERY_MAX_FAILURES = 5;
export const RECOVERY_FAILURE_WINDOW_MS = 15 * 60 * 1000;

/** A fresh code, formatted "XXXXX-XXXXX-XXXXX-XXXXX". */
export function generateRecoveryCode(): string {
  let raw = "";
  for (let i = 0; i < RECOVERY_CODE_LENGTH; i++) raw += ALPHABET[randomInt(0, ALPHABET.length)];
  return formatRecoveryCode(raw);
}

export function formatRecoveryCode(raw: string): string {
  const groups: string[] = [];
  for (let i = 0; i < raw.length; i += GROUP_LENGTH) groups.push(raw.slice(i, i + GROUP_LENGTH));
  return groups.join("-");
}

/**
 * The 20 code characters, upper-cased, with spaces and dashes removed and
 * Crockford's look-alikes folded (O→0, I/L→1). Null if it can't be a code.
 */
export function normalizeRecoveryCode(input: string): string | null {
  if (typeof input !== "string" || input.length > 64) return null;
  const folded = input
    .toUpperCase()
    .replace(/[\s-]/g, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");
  if (folded.length !== RECOVERY_CODE_LENGTH) return null;
  for (const ch of folded) if (!ALPHABET.includes(ch)) return null;
  return folded;
}

/** SHA-256 hex of the normalised code: what the database stores. */
export function hashRecoveryCode(normalized: string): string {
  return createHash("sha256").update(`admin-recovery-v1:${normalized}`).digest("hex");
}

/** Validity in whole minutes, clamped to the allowed range; null if not a number. */
export function parseRecoveryMinutes(value: string | undefined): number | null {
  if (value === undefined) return RECOVERY_DEFAULT_MINUTES;
  if (!/^\d+$/.test(value.trim())) return null;
  const minutes = Number(value.trim());
  if (minutes < RECOVERY_MIN_MINUTES || minutes > RECOVERY_MAX_MINUTES) return null;
  return minutes;
}

const EMAIL_RE = /^[A-Za-z0-9._%+'-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,63}$/;

/**
 * The SQL that stores a code for the one admin account with this email
 * (its sign-in address or its profile address). It inserts nothing unless
 * exactly one admin matches, and returns the expiry so the script can
 * confirm. Holds the hash and the email only, never the code. The email
 * is validated first and quoted, so it can't change the statement.
 */
export function recoveryCodeInsertSql(email: string, codeHash: string, minutes: number): string {
  if (!EMAIL_RE.test(email) || email.length > 254) throw new Error("Not a valid email address.");
  if (!/^[0-9a-f]{64}$/.test(codeHash)) throw new Error("Not a recovery code hash.");
  if (!Number.isInteger(minutes) || minutes < RECOVERY_MIN_MINUTES || minutes > RECOVERY_MAX_MINUTES) {
    throw new Error("Validity out of range.");
  }
  const quoted = `'${email.toLowerCase().replace(/'/g, "''")}'`;
  return `with target as (
  select distinct p.id
  from public.profiles p
  left join auth.users u on u.id = p.id
  where lower(u.email) = ${quoted} or lower(p.email) = ${quoted}
)
insert into public.admin_recovery_codes (user_id, code_hash, expires_at)
select id, '${codeHash}', now() + interval '${minutes} minutes'
from target
where (select count(*) from target) = 1
returning to_char(expires_at at time zone 'Asia/Kolkata', 'DD Mon YYYY, HH24:MI') || ' IST' as valid_until;
`;
}
