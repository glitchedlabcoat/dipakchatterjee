// lib/email/brevo.ts
//
// Brevo's transactional email API through plain fetch (no SDK). Brevo is
// the site's only email provider. Nothing here logs or returns a
// message body, the API key, a recipient address or a full provider
// response: errors come back as Brevo's short code plus a truncated
// message with any address masked.
//
// Brevo specifics this relies on (developers.brevo.com, checked
// 2026-12-21):
//   * POST https://api.brevo.com/v3/smtp/email, key in the `api-key`
//     header; body fields sender{name,email}, to[{email}],
//     replyTo{email,name}, subject, htmlContent, textContent, headers,
//     tags (strings).
//   * 201 {messageId: "<…@…>"}: accepted, not delivered. Delivery is
//     reported later by the transactional webhook (`message-id`, without
//     the angle brackets), see lib/email/brevo-webhook.ts.
//   * `headers`: "Standard email headers are not supported", so only
//     custom X- headers are passed on.
//   * Errors are {code, message}: 400 (invalid_parameter,
//     not_enough_credits, DMARC/DNS codes…), 401 key, 402 activation or
//     credits, 403 permission, 429 rate limit with x-sib-ratelimit-reset
//     (seconds).
//   * NO idempotency key is documented for this endpoint. A repeat of a
//     request that Brevo already accepted sends a second email, so only a
//     definite refusal (429, or a connection that was never made) is
//     reported as retryable; a timeout, dropped connection or 5xx is an
//     unknown outcome and is not retried automatically.

import { parseMailbox } from "@/lib/email/address";
import { redactEmails, type FetchLike, type OutgoingEmail, type SendResult } from "@/lib/email/transport";

export const BREVO_SEND_URL = "https://api.brevo.com/v3/smtp/email";
const USER_AGENT = "janatardipak-web/1.0 (+https://janatardipak.com)";
const REQUEST_TIMEOUT_MS = 10_000;
const MAX_ERROR_LENGTH = 300;
const MAX_RETRY_AFTER_MS = 60 * 60 * 1000;

// Error codes of a connection that was never established: the request
// can't have reached Brevo, so sending it again can't duplicate it.
const NOT_CONNECTED_CODES = new Set(["ENOTFOUND", "EAI_AGAIN", "ECONNREFUSED", "UND_ERR_CONNECT_TIMEOUT"]);

type Failure = Extract<SendResult, { ok: false }>;

function clean(value: string): string {
  const oneLine = redactEmails(value.replace(/\s+/g, " ").trim());
  return oneLine.length > MAX_ERROR_LENGTH ? `${oneLine.slice(0, MAX_ERROR_LENGTH)}…` : oneLine;
}

function mailbox(value: string): { email: string; name?: string } | null {
  const parsed = parseMailbox(value);
  if (!parsed) return null;
  return parsed.name ? { email: parsed.address, name: parsed.name.slice(0, 70) } : { email: parsed.address };
}

/** Brevo's message id without the angle brackets, as its webhooks report it. */
export function normalizeBrevoMessageId(value: string): string {
  return value.trim().replace(/^<|>$/g, "").slice(0, 255);
}

function customHeaders(headers: Record<string, string> | null | undefined): Record<string, string> | null {
  if (!headers) return null;
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) if (/^X-/i.test(name)) out[name] = value;
  return Object.keys(out).length ? out : null;
}

export function classifyBrevoError(status: number, code: string, message: string, resetHeader: string | null): Failure {
  const base = { ok: false as const, status, code: code.slice(0, 64), message: clean(message) };
  if (status === 429) {
    const seconds = Number(resetHeader);
    const retryAfterMs = Number.isFinite(seconds) && seconds >= 0 ? Math.min(seconds * 1000, MAX_RETRY_AFTER_MS) : undefined;
    return { ...base, retryable: true, outcomeUnknown: false, retryAfterMs };
  }
  if (status >= 500) return { ...base, retryable: false, outcomeUnknown: true };
  return { ...base, retryable: false, outcomeUnknown: false };
}

async function readError(res: Response): Promise<{ code: string; message: string }> {
  try {
    const body = (await res.json()) as { code?: unknown; message?: unknown };
    return {
      code: typeof body.code === "string" && body.code ? body.code : `http_${res.status}`,
      message: typeof body.message === "string" ? body.message : res.statusText,
    };
  } catch {
    return { code: `http_${res.status}`, message: res.statusText || "Request failed" };
  }
}

function networkFailure(err: unknown, timeoutMs: number): Failure {
  const name = err instanceof Error ? err.name : "";
  if (name === "TimeoutError" || name === "AbortError") {
    return {
      ok: false,
      retryable: false,
      outcomeUnknown: true,
      status: null,
      code: "timeout",
      message: `Brevo did not answer within ${Math.round(timeoutMs / 1000)} seconds.`,
    };
  }
  const cause = err instanceof Error ? (err.cause as { code?: unknown } | undefined) : undefined;
  const causeCode = typeof cause?.code === "string" ? cause.code : "";
  if (NOT_CONNECTED_CODES.has(causeCode)) {
    return {
      ok: false,
      retryable: true,
      outcomeUnknown: false,
      status: null,
      code: "not_connected",
      message: `Could not connect to Brevo (${causeCode}); nothing was sent.`,
    };
  }
  return {
    ok: false,
    retryable: false,
    outcomeUnknown: true,
    status: null,
    code: "network_error",
    message: "The connection to Brevo failed during the request.",
  };
}

/**
 * @param timeoutMs how long to wait for Brevo (10 s by default; the login code uses less, so it can try twice within one sign-in)
 */
export async function sendBrevoEmail(
  apiKey: string,
  email: OutgoingEmail,
  fetchImpl: FetchLike = fetch,
  timeoutMs: number = REQUEST_TIMEOUT_MS
): Promise<SendResult> {
  const sender = mailbox(email.from);
  if (!sender) {
    return { ok: false, retryable: false, outcomeUnknown: false, status: null, code: "invalid_sender", message: "The sender address is not valid." };
  }

  const body: Record<string, unknown> = {
    sender,
    to: email.to.map((address) => ({ email: address })),
    subject: email.subject,
    htmlContent: email.html,
    textContent: email.text,
  };
  const replyTo = email.replyTo ? mailbox(email.replyTo) : null;
  if (replyTo) body.replyTo = replyTo;
  const headers = customHeaders(email.headers);
  if (headers) body.headers = headers;
  if (email.tags?.length) body.tags = email.tags.map((tag) => tag.value);

  let res: Response;
  try {
    res = await fetchImpl(BREVO_SEND_URL, {
      method: "POST",
      headers: {
        "api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
        "User-Agent": USER_AGENT,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    return networkFailure(err, timeoutMs);
  }

  if (!res.ok) {
    const { code, message } = await readError(res);
    return classifyBrevoError(res.status, code, message, res.headers.get("x-sib-ratelimit-reset"));
  }

  try {
    const data = (await res.json()) as { messageId?: unknown; messageIds?: unknown };
    const id =
      typeof data.messageId === "string"
        ? data.messageId
        : Array.isArray(data.messageIds) && typeof data.messageIds[0] === "string"
          ? data.messageIds[0]
          : "";
    return { ok: true, id: id ? normalizeBrevoMessageId(id) : "" };
  } catch {
    // A 2xx is an acceptance even if its body can't be read.
    return { ok: true, id: "" };
  }
}
