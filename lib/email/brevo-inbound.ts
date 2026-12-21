// lib/email/brevo-inbound.ts
//
// Reads Brevo's inbound parsing webhook (mail sent to the receiving
// subdomain, e.g. office@reply.janatardipak.com) into the same shape as
// Resend's received mail, so lib/email/inbound.ts stores it the same way.
// Used by app/api/webhooks/brevo/inbound/route.ts, which checks the token
// first.
//
// Brevo POSTs { "items": [ ... ] }, one item per received email, with the
// text and HTML bodies inline (so nothing is downloaded afterwards) and
// attachments as metadata plus a DownloadToken. Download tokens are never
// stored: attachments stay metadata only, as with Resend.
//
// Every field is treated as untrusted: addresses are validated, names and
// the subject lose control characters, a Message-ID is kept only in its
// strict <local@domain> form (it is reused in reply headers), bodies are
// capped, and the time stored is when the mail arrived, not the sender's
// own Date header. Brevo's examples and field table disagree on a few
// shapes (Recipients as strings or mailboxes, SpamScore vs Spam.Score), so
// both forms are accepted where it matters.

import { createHash } from "node:crypto";
import { parseMailbox, sanitizeDisplayName } from "@/lib/email/address";
import {
  MAX_ATTACHMENTS,
  MAX_HTML_BODY,
  MAX_TEXT_BODY,
  cleanFilename,
  cleanMessageId,
  type InboundAttachment,
  type ParseResult,
} from "@/lib/email/inbound";

/** Bodies arrive inline, so requests are bigger than delivery reports. */
export const MAX_INBOUND_WEBHOOK_BYTES = 5 * 1024 * 1024;
/** More items than this in one request are acknowledged and ignored. */
export const MAX_INBOUND_ITEMS = 50;
/** Prefix of provider_email_id for mail received through Brevo. */
export const BREVO_INBOUND_ID_PREFIX = "brevo_";

const BREVO_UUID_RE = /^[A-Za-z0-9-]{8,90}$/;
const MAX_ADDRESSES = 50;

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

/** A Brevo mailbox ({ Name, Address }) or a plain address string. */
function mailbox(value: unknown): { name: string | null; address: string } | null {
  if (typeof value === "string") return parseMailbox(value);
  const record = asRecord(value);
  if (!record || typeof record.Address !== "string") return null;
  const parsed = parseMailbox(record.Address);
  if (!parsed) return null;
  const name = typeof record.Name === "string" ? sanitizeDisplayName(record.Name, 120) || null : null;
  return { name, address: parsed.address };
}

function addresses(value: unknown, max = MAX_ADDRESSES): string[] {
  const list = Array.isArray(value) ? value : value ? [value] : [];
  const out: string[] = [];
  for (const entry of list.slice(0, max)) {
    const parsed = mailbox(entry);
    if (parsed) out.push(parsed.address);
  }
  return out;
}

function messageIdOf(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return cleanMessageId(trimmed) ?? (/^[^<>\s]{3,498}$/.test(trimmed) ? cleanMessageId(`<${trimmed}>`) : null);
}

/** Brevo's Uuid when usable, otherwise a hash of the Message-ID, so a retried delivery is stored once. */
function providerIdOf(record: Record<string, unknown>, messageId: string | null): string | null {
  const raw = Array.isArray(record.Uuid) ? record.Uuid[0] : record.Uuid;
  if (typeof raw === "string" && BREVO_UUID_RE.test(raw)) return `${BREVO_INBOUND_ID_PREFIX}${raw}`;
  if (messageId) return `${BREVO_INBOUND_ID_PREFIX}m_${createHash("sha256").update(messageId).digest("hex").slice(0, 40)}`;
  return null;
}

function attachmentsOf(value: unknown): InboundAttachment[] {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, MAX_ATTACHMENTS)
    .map(asRecord)
    .filter((a): a is Record<string, unknown> => a !== null)
    .map((a) => {
      const contentId = typeof a.ContentID === "string" ? a.ContentID.trim().slice(0, 100) : "";
      return {
        id: contentId,
        filename: cleanFilename(a.Name),
        contentType:
          typeof a.ContentType === "string" && a.ContentType.trim()
            ? a.ContentType.slice(0, 100).replace(/[^\w.+/-]/g, "")
            : "application/octet-stream",
        size: typeof a.ContentLength === "number" && Number.isFinite(a.ContentLength) && a.ContentLength >= 0 ? a.ContentLength : null,
        inline: contentId !== "",
      };
    });
}

/** One item of a Brevo inbound webhook, validated. */
export function parseBrevoInboundItem(value: unknown, now: Date = new Date()): ParseResult {
  const record = asRecord(value);
  if (!record) return { ok: false, error: "not an object" };

  const from = mailbox(record.From);
  if (!from) return { ok: false, error: "invalid From" };

  // To, plus the envelope recipients (RCPT TO), so a Bcc'd copy counts.
  const to = [...new Set([...addresses(record.To), ...addresses(record.Recipients)])];
  if (to.length === 0) return { ok: false, error: "no valid recipients" };

  const messageId = messageIdOf(record.MessageId);
  const providerEmailId = providerIdOf(record, messageId);
  if (!providerEmailId) return { ok: false, error: "no usable id" };

  const rawText = typeof record.RawTextBody === "string" ? record.RawTextBody : null;
  const text = rawText ?? (typeof record.ExtractedMarkdownMessage === "string" ? record.ExtractedMarkdownMessage : null);
  const html = typeof record.RawHtmlBody === "string" ? record.RawHtmlBody : null;

  return {
    ok: true,
    value: {
      providerEmailId,
      from,
      to,
      cc: addresses(record.Cc),
      subject: typeof record.Subject === "string" ? record.Subject.replace(/[\u0000-\u001f\u007f]+/g, " ").slice(0, 998) : null,
      messageId,
      receivedAt: now.toISOString(),
      attachments: attachmentsOf(record.Attachments),
      body: {
        text: text ? text.slice(0, MAX_TEXT_BODY) : null,
        html: html ? html.slice(0, MAX_HTML_BODY) : null,
        truncated: (text?.length ?? 0) > MAX_TEXT_BODY || (html?.length ?? 0) > MAX_HTML_BODY,
        replyTo: addresses(record.ReplyTo, 3),
      },
    },
  };
}

/** Whether a stored message came in through Brevo (by its provider_email_id). */
export function isBrevoInboundId(providerEmailId: string | null | undefined): boolean {
  return typeof providerEmailId === "string" && providerEmailId.startsWith(BREVO_INBOUND_ID_PREFIX);
}
