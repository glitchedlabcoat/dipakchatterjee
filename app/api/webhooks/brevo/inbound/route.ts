// app/api/webhooks/brevo/inbound/route.ts
//
// Brevo's inbound parsing webhook: mail sent to the receiving subdomain
// (e.g. office@reply.janatardipak.com) arrives here and goes into the
// dashboard Inbox. See lib/email/brevo-inbound.ts for how an item is read
// and docs/email-system.md for the setup (MX records, the webhook).
//
// Order matters: off (404) until BREVO_WEBHOOK_TOKEN is set (32+
// characters); then the token (X-Webhook-Token, or Authorization: Bearer)
// is checked before the body is read; then, while BREVO_INBOUND_ENABLED
// isn't "true", the request is acknowledged and dropped; then the size
// limit, and only then JSON parsing. Wrong or missing tokens get 401 and
// store nothing.
//
// Brevo signs nothing; the token is the only proof a request is Brevo's.
// Retries are harmless: a message is stored once per Brevo id. Only mail
// addressed to the site's domain (or its subdomains) is kept. Nothing in
// a received message is acted on, and nothing from the payload is logged.

import { NextResponse } from "next/server";
import { getBrevoWebhookToken, getVerifiedDomain, isBrevoInboundEnabled } from "@/lib/email/config";
import { isAuthorizedWebhook } from "@/lib/email/brevo-webhook";
import { MAX_INBOUND_ITEMS, MAX_INBOUND_WEBHOOK_BYTES, parseBrevoInboundItem } from "@/lib/email/brevo-inbound";
import { ingestReceived } from "@/lib/email/inbound";
import { createEmailRuntime } from "@/lib/email/runtime";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const token = getBrevoWebhookToken();
  if (!token) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (!isAuthorizedWebhook(request.headers.get("authorization"), request.headers.get("x-webhook-token"), token)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isBrevoInboundEnabled()) return NextResponse.json({ ok: true, ignored: "receiving is turned off" });

  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_INBOUND_WEBHOOK_BYTES) return NextResponse.json({ error: "Payload too large" }, { status: 413 });

  const raw = await request.text();
  if (Buffer.byteLength(raw) > MAX_INBOUND_WEBHOOK_BYTES) return NextResponse.json({ error: "Payload too large" }, { status: 413 });

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const items = body && typeof body === "object" && !Array.isArray(body) ? (body as { items?: unknown }).items : undefined;
  if (!Array.isArray(items)) return NextResponse.json({ error: "Expected { items: [...] }" }, { status: 400 });

  const { store } = createEmailRuntime();
  const domain = getVerifiedDomain();
  const now = new Date();
  let stored = 0;
  let duplicate = 0;
  let ignored = Math.max(0, items.length - MAX_INBOUND_ITEMS);
  for (const value of items.slice(0, MAX_INBOUND_ITEMS)) {
    const parsed = parseBrevoInboundItem(value, now);
    if (!parsed.ok) {
      ignored += 1;
      continue;
    }
    const result = await ingestReceived(store, parsed.value, domain);
    if (result.status === "stored") stored += 1;
    else if (result.status === "duplicate") duplicate += 1;
    else ignored += 1;
  }
  return NextResponse.json({ ok: true, stored, duplicate, ignored });
}
