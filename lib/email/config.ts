// lib/email/config.ts
//
// Everything secret stays in environment variables (Render dashboard),
// never in the database or the admin UI. Brevo is the only email
// provider:
//   BREVO_API_KEY          sends every outgoing email (the outbox and the
//                          admin login code; lib/email/transport.ts).
//                          Unset, nothing is sent: queued email is
//                          recorded as "not sent" with the reason, and the
//                          login code fails closed in production.
//   BREVO_FROM_EMAIL       default sender, e.g.
//                          `Dipak Chatterjee <office@janatardipak.com>`;
//                          must be a sender verified in Brevo. Its domain
//                          is treated as the verified domain: the settings
//                          page only accepts sender addresses on it, and
//                          received mail is kept only when addressed to it
//                          (or a subdomain, such as reply.janatardipak.com).
//   BREVO_WEBHOOK_TOKEN    shared secret (32+ characters) that Brevo's
//                          webhooks send as X-Webhook-Token or a bearer
//                          token (lib/email/brevo-webhook.ts). Unset,
//                          /api/webhooks/brevo and
//                          /api/webhooks/brevo/inbound are disabled (404).
//   BREVO_INBOUND_ENABLED  "true" turns receiving on (the Inbox, via
//                          /api/webhooks/brevo/inbound). Anything else:
//                          received mail is acknowledged and dropped.
//   CRON_SECRET            bearer token for /api/cron/email
// The UI only ever learns whether each one is set.

import { domainOf, parseMailbox } from "@/lib/email/address";

function env(name: string): string | null {
  const value = process.env[name]?.trim();
  return value ? value : null;
}

export function getBrevoApiKey(): string | null {
  return env("BREVO_API_KEY");
}

/** Shorter tokens are treated as unset, so a weak value can't open the webhooks. */
export const MIN_BREVO_WEBHOOK_TOKEN_LENGTH = 32;

export function getBrevoWebhookToken(): string | null {
  const token = env("BREVO_WEBHOOK_TOKEN");
  return token && token.length >= MIN_BREVO_WEBHOOK_TOKEN_LENGTH ? token : null;
}

export function getDefaultSender(): { name: string | null; address: string } | null {
  return parseMailbox(env("BREVO_FROM_EMAIL"));
}

/** A key and a sender: what the outbox and the login code need to send at all. */
export function isEmailConfigured(): boolean {
  return getBrevoApiKey() !== null && getDefaultSender() !== null;
}

export function getVerifiedDomain(): string | null {
  const sender = getDefaultSender();
  return sender ? domainOf(sender.address) : null;
}

export function getCronSecret(): string | null {
  return env("CRON_SECRET");
}

/** Receiving through Brevo's inbound parsing webhook. */
export function isInboundEnabled(): boolean {
  return env("BREVO_INBOUND_ENABLED") === "true";
}

export type ProviderStatus = {
  /** BREVO_API_KEY is set. */
  apiKeyConfigured: boolean;
  defaultSender: string | null;
  verifiedDomain: string | null;
  /** BREVO_WEBHOOK_TOKEN is set (and long enough): delivery reports and received mail can arrive. */
  webhookConfigured: boolean;
  cronConfigured: boolean;
  inboundEnabled: boolean;
};

export function getProviderStatus(): ProviderStatus {
  const sender = getDefaultSender();
  return {
    apiKeyConfigured: getBrevoApiKey() !== null,
    defaultSender: sender?.address ?? null,
    verifiedDomain: sender ? domainOf(sender.address) : null,
    webhookConfigured: getBrevoWebhookToken() !== null,
    cronConfigured: getCronSecret() !== null,
    inboundEnabled: isInboundEnabled(),
  };
}
