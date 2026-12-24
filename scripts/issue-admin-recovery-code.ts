#!/usr/bin/env node
// scripts/issue-admin-recovery-code.ts
//
// The owner's way to let an administrator finish signing in when the
// login-code email can't be delivered (Brevo down or misconfigured, an
// inbox not receiving), WITHOUT switching 2FA off. Creates one recovery
// code for one admin account and prints it once, here, in your terminal.
// The admin still needs their password; the code replaces only the
// emailed 6-digit code, once.
//
// Who can run it: only someone who can write to the production database
// through the owner's own Supabase access (the linked Supabase CLI, or
// the SQL editor in the Supabase dashboard with --sql). Nothing secret is
// stored in this repository: the code is generated at random when you
// run this, and only its SHA-256 hash is sent to the database. Issuing it
// and using it are both recorded (admin_login_events, shown in Emails →
// Settings → Sign-in codes), and the admin is emailed when it's used.
//
// Usage (from the repository folder, with the Supabase CLI logged in and
// linked to the live project: `npx supabase login`, `npx supabase link`):
//   npm run admin:recovery-code -- --email admin@example.com
//   npm run admin:recovery-code -- --email admin@example.com --minutes 60
//   npm run admin:recovery-code -- --email admin@example.com --sql      # print SQL for the Supabase SQL editor instead
//   npm run admin:recovery-code -- --email admin@example.com --dry-run  # show the SQL only; no code, nothing stored
//
// Default validity 30 minutes (5 to 1440). Give the code to the admin by
// a channel other than the email that isn't working (in person, by
// phone), and never paste it into a chat, ticket or file.

import { spawnSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";
import {
  generateRecoveryCode,
  hashRecoveryCode,
  normalizeRecoveryCode,
  parseRecoveryMinutes,
  recoveryCodeInsertSql,
  RECOVERY_MAX_MINUTES,
  RECOVERY_MIN_MINUTES,
} from "../lib/admin-recovery-code";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function fail(message: string): never {
  console.error(`\n${message}\n`);
  process.exit(1);
}

function argValue(name: string): string | undefined {
  const args = process.argv.slice(2);
  const i = args.indexOf(name);
  if (i === -1) return undefined;
  const value = args[i + 1];
  return value && !value.startsWith("--") ? value : "";
}

const args = process.argv.slice(2);
if (args.includes("--help") || args.includes("-h") || args.length === 0) {
  console.log(
    "Usage: npm run admin:recovery-code -- --email <admin's address> [--minutes N] [--sql] [--dry-run]\n" +
      `Creates a one-time recovery code for that admin (valid ${RECOVERY_MIN_MINUTES}-${RECOVERY_MAX_MINUTES} minutes, default 30).`
  );
  process.exit(0);
}

const email = argValue("--email")?.trim() ?? "";
if (!email) fail("Give the admin's sign-in or profile email with --email.");
const minutes = parseRecoveryMinutes(argValue("--minutes"));
if (minutes === null) fail(`--minutes must be a whole number from ${RECOVERY_MIN_MINUTES} to ${RECOVERY_MAX_MINUTES}.`);

const code = generateRecoveryCode();
const hash = hashRecoveryCode(normalizeRecoveryCode(code) as string);
let sql: string;
try {
  sql = recoveryCodeInsertSql(email, hash, minutes);
} catch (err) {
  fail(err instanceof Error ? err.message : "Could not prepare the SQL.");
}

if (args.includes("--dry-run")) {
  console.log("\n-- Dry run: nothing stored, no code printed. This is the statement that would run:\n");
  console.log(sql);
  process.exit(0);
}

if (args.includes("--sql")) {
  console.log("\n1. In the Supabase dashboard, open the site's project → SQL editor, paste this and run it:\n");
  console.log(sql);
  console.log("2. It must return ONE row (valid_until). No row means no admin matched that email, and the code below won't work.\n");
  console.log(`3. The recovery code (shown once, works once, ${minutes} minutes from when the SQL runs):\n\n   ${code}\n`);
  process.exit(0);
}

// Through the linked Supabase CLI (the owner's own login). The SQL file
// holds the hash and the email, never the code, and is deleted at once.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "admin-recovery-"));
const file = path.join(dir, "issue.sql");
fs.writeFileSync(file, sql, { mode: 0o600 });
let result;
try {
  result = spawnSync(`npx supabase db query --linked -f "${file}"`, {
    cwd: repoRoot,
    shell: true,
    encoding: "utf8",
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
  });
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}

const out = `${result.stdout ?? ""}`;
const validUntil = /"valid_until"\s*:\s*"([^"]+)"/.exec(out)?.[1];
if (result.status !== 0 || !validUntil) {
  const why = /"rows"\s*:\s*\[\s*\]/.test(out)
    ? `No admin account matches ${email} (or more than one does), so no code was stored.`
    : "The Supabase CLI couldn't run the statement, so no code was stored. Check `npx supabase login` and `npx supabase link`, or use --sql with the Supabase dashboard.";
  const tail = `${result.stderr ?? ""}`.trim().split("\n").slice(-4).join("\n");
  fail(`${why}${tail ? `\n\nSupabase CLI said:\n${tail}` : ""}`);
}

console.log(`\nRecovery code for ${email} (shown once; works once; valid until ${validUntil}):\n\n   ${code}\n`);
console.log("On the sign-in page: enter the password, then \"Can't get the email? Use a recovery code\".");
console.log("Its issue is recorded in Emails → Settings → Sign-in codes.\n");
