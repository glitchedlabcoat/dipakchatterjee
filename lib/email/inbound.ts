// lib/email/inbound.ts
//
// Storing received mail and applying delivery reports, shared by Brevo's
// two webhooks (both check BREVO_WEBHOOK_TOKEN first):
//
//   Received mail   Feature D. app/api/webhooks/brevo/inbound/route.ts
//                   parses Brevo's payload (lib/email/brevo-inbound.ts)
//                   into ParsedReceived, body included; ingestReceived()
//                   stores it. Duplicate deliveries collapse on the unique
//                   provider_email_id. Only mail addressed to the verified
//                   domain (or a subdomain) is kept. Attachments are
//                   recorded as metadata (name, type, size) and never
//                   downloaded. Nothing in a received message is ever acted
//                   on: it can't trigger a reply, a status change or a
//                   notification, however official it looks.
//
//   Delivery status For messages this site sent, matched on Brevo's
//                   message id (app/api/webhooks/brevo/route.ts). Applied
//                   by rank, so a late or repeated event can't move a
//                   message backwards (e.g. a delayed event arriving after
//                   delivered is ignored).

import type { EmailStatus, EmailStore } from "@/lib/email/store";
import type { Json } from "@/types/database.types";
import { isOnDomain, isValidEmail, normalizeEmail } from "@/lib/email/address";
import { PROVIDER_NAME } from "@/lib/email/transport";

export const MAX_TEXT_BODY = 100_000;
export const MAX_HTML_BODY = 300_000;
export const MAX_ATTACHMENTS = 50;

export type InboundAttachment = {
  id: string;
  filename: string;
  contentType: string;
  size: number | null;
  inline: boolean;
};

export type ParsedReceived = {
  providerEmailId: string;
  from: { name: string | null; address: string };
  to: string[];
  cc: string[];
  subject: string | null;
  messageId: string | null;
  receivedAt: string;
  attachments: InboundAttachment[];
  /** The body, which Brevo's webhook carries inline; stored as "fetched", never downloaded later. */
  body: { text: string | null; html: string | null; truncated: boolean; replyTo: string[] };
};

// An RFC 5322 Message-ID as it appears in headers: <local@domain>, no
// whitespace or angle brackets inside. Anything else is dropped so it can
// never be used to inject a header into a reply.
const MESSAGE_ID_RE = /^<[^<>\s]{3,500}>$/;

export function cleanFilename(name: unknown): string {
  if (typeof name !== "string") return "attachment";
  const base = name.split(/[\\/]/).pop() ?? "";
  const cleaned = base.replace(/[\u0000-\u001f\u007f<>:"|?*]/g, "_").trim().slice(0, 200);
  return cleaned || "attachment";
}

export function cleanMessageId(value: unknown): string | null {
  return typeof value === "string" && MESSAGE_ID_RE.test(value.trim()) ? value.trim() : null;
}

export type ParseResult = { ok: true; value: ParsedReceived } | { ok: false; error: string };

export type IngestResult =
  | { status: "stored"; id: string }
  | { status: "duplicate"; id: string }
  | { status: "ignored"; reason: string };

export async function ingestReceived(
  store: EmailStore,
  parsed: ParsedReceived,
  verifiedDomain: string | null
): Promise<IngestResult> {
  if (!verifiedDomain) return { status: "ignored", reason: "no verified domain configured" };
  if (!parsed.to.some((address) => isOnDomain(address, verifiedDomain))) {
    return { status: "ignored", reason: "not addressed to the verified domain" };
  }

  const result = await store.insertInbound({
    provider_email_id: parsed.providerEmailId,
    message_id: parsed.messageId,
    from_address: parsed.from.address,
    from_name: parsed.from.name,
    to_addresses: parsed.to,
    cc_addresses: parsed.cc,
    subject: parsed.subject,
    attachments: parsed.attachments as unknown as Json,
    received_at: parsed.receivedAt,
    text_body: parsed.body.text,
    html_body: parsed.body.html,
    body_truncated: parsed.body.truncated,
    body_status: "fetched",
    reply_to_addresses: parsed.body.replyTo,
  });
  return result.inserted ? { status: "stored", id: result.id } : { status: "duplicate", id: result.id };
}

// ---------------------------------------------------------------------------
// Delivery reports for outbound mail

const RANK: Partial<Record<EmailStatus, number>> = {
  sent: 1,
  delivery_delayed: 2,
  delivered: 3,
  bounced: 4,
  complained: 4,
  failed: 4,
  suppressed: 4,
};

/** One provider-reported status change for a message this site sent. */
export type DeliveryUpdate = {
  /** The message id as stored in email_messages.provider_message_id. */
  providerId: string;
  status: EmailStatus;
  /** The provider's event in words, e.g. "bounced" or "hard bounce". */
  eventName: string;
  /** When the provider says it happened (ISO). */
  at: string;
  /** The provider's reason, already masked; stored, never logged. */
  reason?: string | null;
};

/** Applies a delivery update by rank, so a late or repeated event can't move a message backwards. */
export async function applyDeliveryUpdate(store: EmailStore, update: DeliveryUpdate): Promise<"updated" | "ignored"> {
  const row = await store.findMessageByProviderId(update.providerId);
  if (!row) return "ignored";

  const next = update.status;
  const currentRank = RANK[row.status as EmailStatus] ?? 0;
  const nextRank = RANK[next] ?? 0;
  if (nextRank < currentRank || (nextRank === currentRank && row.status === next)) return "ignored";

  const reason = update.reason ? ` (${update.reason})` : "";
  await store.updateMessage(row.id, {
    status: next,
    last_event_at: update.at,
    last_error: nextRank === 4 && next !== "complained" ? `${PROVIDER_NAME} reported: ${update.eventName}${reason}` : row.last_error,
    updated_at: new Date().toISOString(),
  });
  return "updated";
}

/** Recipient to use when replying to a received message. */
export function replyRecipient(row: { reply_to_addresses: string[]; from_address: string }): string | null {
  const candidate = row.reply_to_addresses[0] ?? row.from_address;
  const normalized = normalizeEmail(candidate);
  return isValidEmail(normalized) ? normalized : null;
}
