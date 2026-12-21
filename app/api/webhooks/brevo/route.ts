// app/api/webhooks/brevo/route.ts
//
// Brevo's delivery-status webhook for mail this site sent (receipts,
// office notifications, reminders, admin messages). See
// lib/email/brevo-webhook.ts for the event mapping.
//
// Order matters: the route is off (404) until BREVO_WEBHOOK_TOKEN is set
// (32+ characters); then the token (X-Webhook-Token, or Authorization:
// Bearer) is checked before the body is read; then the size limit, and
// only then JSON parsing. Wrong or missing tokens get 401 and touch
// nothing.
//
// Brevo retries on errors, and a replay is harmless: status only moves
// forward. Ignored events are acknowledged (200) so Brevo doesn't keep
// retrying them. Nothing from the payload is ever logged: it carries the
// recipient's address and the subject.
//
// Receiving mail is not handled here. Brevo's inbound parsing would need
// a separate subdomain with MX records; it stays off (docs/email-system.md).

import { NextResponse } from "next/server";
import { getBrevoWebhookToken } from "@/lib/email/config";
import {
  MAX_EVENTS_PER_REQUEST,
  MAX_WEBHOOK_BYTES,
  brevoEventList,
  isAuthorizedWebhook,
  parseBrevoEvent,
} from "@/lib/email/brevo-webhook";
import { applyDeliveryUpdate } from "@/lib/email/inbound";
import { createEmailRuntime } from "@/lib/email/runtime";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const token = getBrevoWebhookToken();
  if (!token) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (!isAuthorizedWebhook(request.headers.get("authorization"), request.headers.get("x-webhook-token"), token)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_WEBHOOK_BYTES) return NextResponse.json({ error: "Payload too large" }, { status: 413 });

  const raw = await request.text();
  if (Buffer.byteLength(raw) > MAX_WEBHOOK_BYTES) return NextResponse.json({ error: "Payload too large" }, { status: 413 });

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const events = brevoEventList(body);
  if (!events) return NextResponse.json({ error: "Expected an event or a list of events" }, { status: 400 });

  const { store } = createEmailRuntime();
  let updated = 0;
  let ignored = Math.max(0, events.length - MAX_EVENTS_PER_REQUEST);
  for (const value of events.slice(0, MAX_EVENTS_PER_REQUEST)) {
    const update = parseBrevoEvent(value);
    const result = update ? await applyDeliveryUpdate(store, update) : "ignored";
    if (result === "updated") updated += 1;
    else ignored += 1;
  }
  return NextResponse.json({ ok: true, updated, ignored });
}
