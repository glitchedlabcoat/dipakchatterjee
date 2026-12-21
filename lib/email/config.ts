// lib/email/config.ts
//
// Everything secret stays in environment variables (Render dashboard),
// never in the database or the admin UI:
//   BREVO_API_KEY          sends every outgoing email through Brevo while
//                          it is set (lib/email/transport.ts); unset, the
//                          RESEND_* variables below are used as before
//   BREVO_FROM_EMAIL       optional sender for Brevo, e.g.
//                          `Dipak Chatterjee <office@janatardipak.com>`;
//                          unset, RESEND_FROM_EMAIL is used. Either way the
//                          address must be a sender verified in Brevo.
//   BREVO_WEBHOOK_TOKEN    shared secret (32+ characters) Brevo's webhooks
//                          send as X-Webhook-Token (lib/email/brevo-webhook.ts);
//                          unset, /api/webhooks/brevo and
//                          /api/webhooks/brevo/inbound are disabled (404)
//   BREVO_INBOUND_ENABLED  "true" turns receiving through Brevo on (the
//                          Inbox, via /api/webhooks/brevo/inbound). Unset,
//                          received mail is acknowledged and dropped.
//   RESEND_API_KEY         sends mail; reading received mail needs a key
//                          with "Full access" (a sending-only key can't)
//   RESEND_FROM_EMAIL      default sender, e.g.
//                          `Dipak Chatterjee <office@janatardipak.com>`.
//                          Its domain is treated as the verified domain:
//                          the settings page only accepts sender
//                          addresses on it, and the inbound webhook only
//                          stores mail addressed to it.
//   RESEND_WEBHOOK_SECRET  signing secret (whsec_…) of the Resend webhook
//                          pointed at /api/webhooks/resend
//   CRON_SECRET            bearer token for /api/cron/email
//   RESEND_INBOUND_ENABLED "true" turns receiving on (the Inbox). Unset,
//                          the webhook acknowledges `email.received`
//                          events and drops them: nothing is stored or
//                          fetched from Resend. The office doesn't
//                          receive mail at the domain yet; before turning
//                          this on, bound the received-body download in
//                          lib/email/resend.ts (it reads the whole JSON).
// The UI only ever learns whether each one is set.

import { domainOf, parseMailbox } from "@/lib/email/address";

function env(name: string): string | null {
  const value = process.env[name]?.trim();
  return value ? value : null;
}

export function getResendApiKey(): string | null {
  return env("RESEND_API_KEY");
}

export function getBrevoApiKey(): string | null {
  return env("BREVO_API_KEY");
}

/** Shorter tokens are treated as unset, so a weak value can't open the webhook. */
export const MIN_BREVO_WEBHOOK_TOKEN_LENGTH = 32;

export function getBrevoWebhookToken(): string | null {
  const token = env("BREVO_WEBHOOK_TOKEN");
  return token && token.length >= MIN_BREVO_WEBHOOK_TOKEN_LENGTH ? token : null;
}

/** The provider that sends while the environment stays as it is (see lib/email/transport.ts). */
export function getActiveProvider(): "brevo" | "resend" | null {
  if (getBrevoApiKey()) return "brevo";
  if (getResendApiKey()) return "resend";
  return null;
}

export function getDefaultSender(): { name: string | null; address: string } | null {
  const brevoSender = getActiveProvider() === "brevo" ? env("BREVO_FROM_EMAIL") : null;
  return parseMailbox(brevoSender ?? env("RESEND_FROM_EMAIL"));
}

/** A provider and a sender: what the outbox and the login code need to send at all. */
export function isEmailConfigured(): boolean {
  return getActiveProvider() !== null && getDefaultSender() !== null;
}

export function getVerifiedDomain(): string | null {
  const sender = getDefaultSender();
  return sender ? domainOf(sender.address) : null;
}

export function getWebhookSecret(): string | null {
  return env("RESEND_WEBHOOK_SECRET");
}

export function getCronSecret(): string | null {
  return env("CRON_SECRET");
}

/** Receiving through Resend's webhook (email.received). */
export function isResendInboundEnabled(): boolean {
  return env("RESEND_INBOUND_ENABLED") === "true";
}

/** Receiving through Brevo's inbound parsing webhook. */
export function isBrevoInboundEnabled(): boolean {
  return env("BREVO_INBOUND_ENABLED") === "true";
}

/** Whether the Inbox receives mail through either provider. */
export function isInboundEnabled(): boolean {
  return isBrevoInboundEnabled() || isResendInboundEnabled();
}

export type ProviderStatus = {
  /** The provider that sends now: "brevo", "resend" or null (nothing configured). */
  provider: "brevo" | "resend" | null;
  brevoKeyConfigured: boolean;
  resendKeyConfigured: boolean;
  brevoWebhookConfigured: boolean;
  apiKeyConfigured: boolean;
  defaultSender: string | null;
  verifiedDomain: string | null;
  webhookConfigured: boolean;
  cronConfigured: boolean;
  inboundEnabled: boolean;
  /** Which provider receives for the Inbox: Brevo wins if both are switched on. */
  inboundProvider: "brevo" | "resend" | null;
};

export function getProviderStatus(): ProviderStatus {
  const sender = getDefaultSender();
  return {
    provider: getActiveProvider(),
    brevoKeyConfigured: Boolean(getBrevoApiKey()),
    resendKeyConfigured: Boolean(getResendApiKey()),
    brevoWebhookConfigured: Boolean(getBrevoWebhookToken()),
    apiKeyConfigured: getActiveProvider() !== null,
    defaultSender: sender?.address ?? null,
    verifiedDomain: sender ? domainOf(sender.address) : null,
    webhookConfigured: Boolean(getWebhookSecret()),
    cronConfigured: Boolean(getCronSecret()),
    inboundEnabled: isInboundEnabled(),
    inboundProvider: isBrevoInboundEnabled() ? "brevo" : isResendInboundEnabled() ? "resend" : null,
  };
}
