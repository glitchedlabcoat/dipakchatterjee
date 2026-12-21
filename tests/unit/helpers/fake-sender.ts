// tests/unit/helpers/fake-sender.ts
//
// Stands in for Brevo: records every call and answers from a scripted
// queue. Like Brevo, it has no duplicate protection: every accepted call
// is an email a recipient gets, so `delivered` counts real deliveries and
// a test can prove a message never arrives twice.

import type { OutgoingEmail, SendResult } from "@/lib/email/transport";

export type SentCall = { email: OutgoingEmail };

export class FakeSender {
  calls: SentCall[] = [];
  /** Accepted sends: what a recipient would get. */
  delivered: SentCall[] = [];
  private script: SendResult[] = [];
  private counter = 0;
  /** Optional hook run before answering (e.g. to interleave a concurrent call). */
  beforeAnswer?: () => Promise<void>;

  /** Queue the next answers; when empty, every send succeeds. */
  respond(...results: SendResult[]) {
    this.script.push(...results);
    return this;
  }

  send = async (email: OutgoingEmail): Promise<SendResult> => {
    this.calls.push({ email });
    if (this.beforeAnswer) await this.beforeAnswer();
    const result = this.script.shift() ?? { ok: true as const, id: `20261221.${++this.counter}@smtp-relay.mailin.fr` };
    if (result.ok) this.delivered.push({ email });
    return result;
  };
}

/** A definite refusal (rate limit): nothing was sent, so a retry can't duplicate it. */
export const transientError: SendResult = {
  ok: false,
  retryable: true,
  outcomeUnknown: false,
  status: 429,
  code: "too_many_requests",
  message: "Brevo rate limit reached",
};

/** A 5xx: Brevo may or may not have accepted the message. */
export const unknownOutcomeError: SendResult = {
  ok: false,
  retryable: false,
  outcomeUnknown: true,
  status: 500,
  code: "internal_error",
  message: "Brevo had a problem",
};

export const permanentError: SendResult = {
  ok: false,
  retryable: false,
  outcomeUnknown: false,
  status: 400,
  code: "invalid_parameter",
  message: "Invalid `to` field",
};
