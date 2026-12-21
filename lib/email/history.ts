// lib/email/history.ts
//
// How stored email history is described to administrators. Brevo is the
// only provider now, but messages sent before the switch keep the ids
// and reports of the previous email provider; those are described in
// neutral words, never by that provider's name.

import { PROVIDER_NAME, isBrevoMessageId } from "@/lib/email/transport";

/** Who accepted a message, read from the id the provider returned. */
export function acceptedLabel(providerMessageId: string | null | undefined): string {
  if (!providerMessageId) return "Accepted for delivery";
  return isBrevoMessageId(providerMessageId) ? `Accepted by ${PROVIDER_NAME}` : "Accepted by the previous email provider";
}

/**
 * The stored error or report to show for a message. For a message the
 * previous email provider accepted, its stored report is replaced by a
 * neutral line; the status badge still shows what happened.
 */
export function displayedError(row: { last_error: string | null; provider_message_id?: string | null }): string | null {
  if (!row.last_error) return null;
  if (row.provider_message_id && !isBrevoMessageId(row.provider_message_id)) {
    return "Reported by the previous email provider.";
  }
  return row.last_error;
}
