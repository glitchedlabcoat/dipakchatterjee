// app/api/admin/heartbeat/route.ts
//
// Lightweight endpoint SessionTimer calls on user activity to slide the
// 15-minute inactivity window forward without a full page reload.
// Requires an already-valid OTP session (won't resurrect an expired or
// missing one — that's a fresh login, not a heartbeat).
//
// The optional JSON body {"reason": ...} is for closing the tab
// (lib/admin-tab-close.ts). A freshly loaded dashboard page sends
// "reload" or "open"; SessionTimer's activity pings and other open tabs
// send none ("activity"). A session in its short closing window (the tab
// was just closed) resumes on "reload" or "activity", and ends on "open":
// the dashboard was reopened rather than reloaded, so the admin is signed
// out completely and told why on the login page.

import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/utils/supabase/server";
import { decideSessionPing, parseSessionPing } from "@/lib/admin-tab-close";
import {
  OTP_SESSION_COOKIE,
  OTP_SESSION_TTL_SECONDS,
  createOtpSessionToken,
  otpSessionCookieOptions,
  verifyOtpSessionToken,
} from "@/lib/otp-session";

export async function POST(request: Request) {
  const ping = parseSessionPing(await request.text().catch(() => ""));
  const supabase = await createClient();

  // A transient auth-check failure here should just fail this one
  // heartbeat (the client-side SessionTimer already tolerates a failed
  // ping and retries on the next interval) rather than surfacing as an
  // unhandled 500 from a route a client polls repeatedly.
  let user: Awaited<ReturnType<typeof supabase.auth.getUser>>["data"]["user"] = null;
  try {
    const {
      data: { user: fetchedUser },
    } = await supabase.auth.getUser();
    user = fetchedUser;
  } catch (err) {
    console.error("[heartbeat] auth.getUser() failed:", err);
  }

  if (!user) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const cookieStore = await cookies();
  const existing = verifyOtpSessionToken(cookieStore.get(OTP_SESSION_COOKIE)?.value);
  const decision = decideSessionPing(existing && existing.userId === user.id ? existing : null, ping);

  if (decision === "reject") {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  if (decision === "end") {
    // Same as signing out (app/admin/session-actions.ts).
    await supabase.auth.signOut().catch((err: unknown) => console.error("[heartbeat] signOut failed:", err));
    cookieStore.delete(OTP_SESSION_COOKIE);
    return NextResponse.json({ ok: false, ended: true }, { status: 401 });
  }

  const token = createOtpSessionToken(user.id);
  cookieStore.set(OTP_SESSION_COOKIE, token, otpSessionCookieOptions(OTP_SESSION_TTL_SECONDS));

  return NextResponse.json({ ok: true, expiresInSeconds: OTP_SESSION_TTL_SECONDS });
}
