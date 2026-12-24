// lib/login-code-failure.ts
//
// Why a login-code email wasn't sent, in words an administrator can act
// on. Pure (no I/O), shared by the server (lib/otp-login.ts), the sign-in
// pages and the dashboard's sign-in activity list.
//
// Written after the 24 Dec 2026 lockout: Brevo's outage answered with a
// timeout, a 503 and a bare 403, and the admin saw only Next.js's generic
// production error, then a page claiming a code had been sent. The
// messages never include the code, an address or a key; Brevo's own short
// error (already address-masked by lib/email/brevo.ts) is kept for the
// audit log only.

import type { SendResult } from "@/lib/email/transport";

export type LoginCodeFailureKind =
  | "not_configured"
  | "brevo_unavailable"
  | "ip_not_authorised"
  | "key_rejected"
  | "account_problem"
  | "sender_rejected"
  | "rate_limited"
  | "unknown";

const KINDS: readonly LoginCodeFailureKind[] = [
  "not_configured",
  "brevo_unavailable",
  "ip_not_authorised",
  "key_rejected",
  "account_problem",
  "sender_rejected",
  "rate_limited",
  "unknown",
];

export const BREVO_STATUS_URL = "https://status.brevo.com";

type Failure = Extract<SendResult, { ok: false }>;

/**
 * Brevo's API answers errors as JSON ({code, message}); lib/email/brevo.ts
 * names the code "http_<status>" when the body wasn't JSON, which means
 * something in front of Brevo's API (its edge or load balancer) answered,
 * as during an outage.
 */
function cameFromBrevoEdge(failure: Failure): boolean {
  return /^http_\d{3}$/.test(failure.code);
}

export function classifyLoginCodeFailure(failure: Failure): LoginCodeFailureKind {
  const status = failure.status;
  if (failure.code === "timeout" || failure.code === "network_error" || failure.code === "not_connected") return "brevo_unavailable";
  if (status !== null && status >= 500) return "brevo_unavailable";
  if (status === 429) return "rate_limited";
  if (cameFromBrevoEdge(failure)) return "brevo_unavailable";
  if (status === 401 && /unrecogni[sz]ed ip|authori[sz]ed_?ips/i.test(failure.message)) return "ip_not_authorised";
  if (status === 401) return "key_rejected";
  if (status === 402 || status === 403) return "account_problem";
  if (status === 400 && /sender/i.test(`${failure.code} ${failure.message}`)) return "sender_rejected";
  if (failure.code === "invalid_sender") return "sender_rejected";
  return "unknown";
}

/**
 * Worth another try within the same sign-in: a blip at Brevo. Repeating a
 * login-code email is harmless (it carries the same code), unlike a
 * citizen's receipt, so even an unknown outcome is retried here. A
 * definite refusal from Brevo's API (key, IP, credits, sender) isn't:
 * it won't change in a second.
 */
export function isWorthRetrying(failure: Failure): boolean {
  return classifyLoginCodeFailure(failure) === "brevo_unavailable" || failure.retryable;
}

/** What the person signing in reads. */
export function loginCodeFailureMessage(kind: LoginCodeFailureKind): string {
  switch (kind) {
    case "brevo_unavailable":
      return `Brevo, the email service, isn't responding right now, so your code could not be sent. This is usually temporary: try again in a few minutes (Brevo's status: ${BREVO_STATUS_URL}). If you can't wait, use a recovery code.`;
    case "ip_not_authorised":
      return "Brevo refused to send: this server's address isn't on Brevo's list of authorised IPs. An owner must add Render's outbound IP ranges in Brevo (your name → Security → Authorised IPs). Meanwhile, use a recovery code.";
    case "key_rejected":
      return "Brevo refused the site's API key (BREVO_API_KEY on Render), so no code was sent. An owner must check the key in Brevo and on Render. Meanwhile, use a recovery code.";
    case "account_problem":
      return "Brevo refused to send from the site's account (credits, activation or permissions), so no code was sent. An owner must check the Brevo account. Meanwhile, use a recovery code.";
    case "sender_rejected":
      return "Brevo refused the sender address (BREVO_FROM_EMAIL must be a verified Brevo sender), so no code was sent. Meanwhile, use a recovery code.";
    case "rate_limited":
      return "Brevo is limiting how fast the site can send. Wait a minute and try again.";
    case "not_configured":
      return "Email sending isn't set up on the server (BREVO_API_KEY and BREVO_FROM_EMAIL on Render), so no code can be sent. Use a recovery code.";
    default:
      return "Brevo didn't accept the email, so your code could not be sent. Try again in a minute, or use a recovery code.";
  }
}

function shortReason(kind: LoginCodeFailureKind): string {
  switch (kind) {
    case "brevo_unavailable":
      return "Brevo, the email service, isn't responding properly";
    case "ip_not_authorised":
      return "Brevo doesn't accept requests from this server's IP address";
    case "key_rejected":
      return "Brevo refused the site's API key";
    case "account_problem":
      return "Brevo refused to send from the site's account";
    case "sender_rejected":
      return "Brevo refused the sender address";
    case "rate_limited":
      return "Brevo is limiting how fast the site can send";
    case "not_configured":
      return "email sending isn't set up on the server";
    default:
      return "Brevo didn't accept the email";
  }
}

/**
 * The sign-in page's message for a send that didn't go through.
 * codeStillLive: a code is still waiting (sent earlier, or Brevo may have
 * taken it after all), so an email that does arrive still works.
 */
export function describeLoginCodeProblem(kind: LoginCodeFailureKind, codeStillLive: boolean): string {
  if (!codeStillLive) return loginCodeFailureMessage(kind);
  return `The last attempt to send your code didn't go through: ${shortReason(kind)}. If an email with your code does arrive (check spam too), it still works until it expires; "Send the code again" repeats the same code. If nothing comes, use a recovery code.`;
}

/** Stored in admin_login_events.detail as "<kind>|<Brevo's short error>". */
export function encodeFailureDetail(kind: LoginCodeFailureKind, brevoDetail: string): string {
  return `${kind}|${brevoDetail}`.slice(0, 500);
}

export function decodeFailureDetail(detail: string | null | undefined): { kind: LoginCodeFailureKind; brevoDetail: string } {
  const text = detail ?? "";
  const bar = text.indexOf("|");
  const head = bar === -1 ? text : text.slice(0, bar);
  const kind = (KINDS as readonly string[]).includes(head) ? (head as LoginCodeFailureKind) : "unknown";
  return { kind, brevoDetail: bar === -1 ? "" : text.slice(bar + 1) };
}
