// app/api/admin/session-close/route.ts
//
// The beacon a dashboard tab sends as it closes (components/admin/
// TabCloseGuard.tsx, after the browser's "Leave site?" dialog). It turns
// the dashboard session cookie into its "closing" form for a few seconds
// at most (lib/admin-tab-close.ts): a reload picks it back up, anything
// else ends it.
//
// It can only shorten a session that is already valid, never create or
// lengthen one, so it needs nothing but the signed cookie itself (no
// Supabase call while the page is unloading). Cookies are SameSite=Lax,
// so another site's POST arrives without them and does nothing.

import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { closingSessionTtlSeconds } from "@/lib/admin-tab-close";
import {
  OTP_SESSION_COOKIE,
  createClosingSessionToken,
  otpSessionCookieOptions,
  verifyOtpSessionToken,
} from "@/lib/otp-session";

export async function POST() {
  const cookieStore = await cookies();
  const session = verifyOtpSessionToken(cookieStore.get(OTP_SESSION_COOKIE)?.value);

  if (session) {
    const ttl = closingSessionTtlSeconds(session.exp, Date.now());
    // Under a second left: let it lapse on its own.
    if (ttl > 0) {
      cookieStore.set(OTP_SESSION_COOKIE, createClosingSessionToken(session.userId, ttl), otpSessionCookieOptions(ttl));
    }
  }

  return new NextResponse(null, { status: 204 });
}
