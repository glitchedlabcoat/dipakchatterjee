// lib/email/brevo-webhook.ts
//
// Reads Brevo's transactional webhook events (delivery status for mail
// this site sent) and turns them into the outbox's statuses. Used by
// app/api/webhooks/brevo/route.ts, which checks the token first.
//
// Brevo signs nothing: no HMAC and no timestamp. Instead every request
// must carry the shared secret BREVO_WEBHOOK_TOKEN, in either of two
// headers (both compared in constant time):
//   X-Webhook-Token: <token>        set through the webhook's documented
//                                   "headers" option (POST /v3/webhooks,
//                                   headers: [{ key, value }]); preferred
//   Authorization: Bearer <token>   in case the webhook's "auth" option is
//                                   used instead (its allowed types aren't
//                                   documented, checked 21 December 2026)
// Without a timestamp a captured request could be replayed; that is
// harmless here, because an event can only move a message's status
// forward, to a state Brevo really reported for that message.
//
// Event → status:
//   request                      sent (Brevo accepted it)
//   deferred, soft_bounce        delivery_delayed
//   delivered                    delivered
//   hard_bounce, invalid_email   bounced
//   blocked                      suppressed (Brevo refused the address)
//   spam                         complained
//   error                        failed
// Opens, clicks, unsubscribes and anything else are ignored: the site
// doesn't track opens or clicks, and sends no marketing mail.

import { createHash, timingSafeEqual } from "node:crypto";
import type { EmailStatus } from "@/lib/email/store";
import { normalizeBrevoMessageId } from "@/lib/email/brevo";
import { redactEmails } from "@/lib/email/transport";
import type { DeliveryUpdate } from "@/lib/email/inbound";

/** Brevo's webhook payloads are small JSON; anything bigger isn't genuine. */
export const MAX_WEBHOOK_BYTES = 256 * 1024;
/** More events than this in one batch are acknowledged and ignored. */
export const MAX_EVENTS_PER_REQUEST = 500;
const MAX_REASON_LENGTH = 200;

const EVENT_STATUS: Record<string, EmailStatus> = {
  request: "sent",
  deferred: "delivery_delayed",
  soft_bounce: "delivery_delayed",
  delivered: "delivered",
  hard_bounce: "bounced",
  invalid_email: "bounced",
  blocked: "suppressed",
  spam: "complained",
  error: "failed",
};

// The id Brevo returns when it accepts a message (stored without angle
// brackets, lib/email/brevo.ts): something@domain, no whitespace. Ids of
// messages the previous email provider accepted have no "@", so Brevo's
// events can never touch them.
const BREVO_MESSAGE_ID_RE = /^[^\s<>@"]{1,200}@[A-Za-z0-9.-]{1,200}$/;

function sameSecret(given: string, token: string): boolean {
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(token).digest();
  return timingSafeEqual(a, b);
}

/** Whether a request carries the token, as "Authorization: Bearer <token>" or "X-Webhook-Token: <token>". */
export function isAuthorizedWebhook(authorization: string | null, tokenHeader: string | null, token: string): boolean {
  const bearer = authorization ? /^Bearer\s+(\S+)$/i.exec(authorization.trim()) : null;
  if (bearer && sameSecret(bearer[1], token)) return true;
  const custom = tokenHeader?.trim();
  return Boolean(custom) && sameSecret(custom!, token);
}

// ts_event and ts are documented in seconds. ts_epoch isn't used: Brevo's
// own examples show it in both seconds and milliseconds.
function eventTime(record: Record<string, unknown>): string {
  for (const seconds of [record.ts_event, record.ts]) {
    if (typeof seconds === "number" && Number.isFinite(seconds) && seconds > 0) return new Date(seconds * 1000).toISOString();
  }
  return new Date().toISOString();
}

/** One webhook event as a delivery update, or null when it's ignored or malformed. */
export function parseBrevoEvent(value: unknown): DeliveryUpdate | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;

  const name = typeof record.event === "string" ? record.event : "";
  if (!Object.hasOwn(EVENT_STATUS, name)) return null;

  const rawId = record["message-id"];
  if (typeof rawId !== "string") return null;
  const providerId = normalizeBrevoMessageId(rawId);
  if (!BREVO_MESSAGE_ID_RE.test(providerId)) return null;

  const reason = typeof record.reason === "string" && record.reason.trim()
    ? redactEmails(record.reason.trim()).slice(0, MAX_REASON_LENGTH)
    : null;

  return {
    providerId,
    status: EVENT_STATUS[name],
    eventName: name.replace(/_/g, " "),
    at: eventTime(record),
    reason,
  };
}

/** The events in a request body: one object, or an array when batching is on. Null if neither. */
export function brevoEventList(body: unknown): unknown[] | null {
  if (Array.isArray(body)) return body;
  if (body && typeof body === "object") return [body];
  return null;
}
