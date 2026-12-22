// lib/admin-tab-close.ts
//
// Closing the dashboard tab signs the admin out. Pure rules, no Next.js
// or DOM imports, shared by the browser side
// (components/admin/TabCloseGuard.tsx) and the two routes it calls.
//
// How it works:
//   1. Closing the tab (or reloading, or typing another address) makes
//      the browser ask first: its own "Leave site?" dialog. Browsers
//      don't let a page change that dialog's wording, and they only show
//      it once the admin has clicked or typed something on the page.
//   2. If the admin leaves anyway, the page's last act is a beacon to
//      POST /api/admin/session-close. That turns the dashboard session
//      cookie into its "closing" form (lib/otp-session.ts), valid for
//      TAB_CLOSE_GRACE_SECONDS at most.
//   3. The page has no way to tell a close from a reload at that moment,
//      so the next page load decides, with one heartbeat
//      (POST /api/admin/heartbeat with a reason):
//        - "reload": the same tab reloaded; the session resumes.
//        - "open": any other load (a new tab, a typed address, a
//          reopened tab, Back into the dashboard): a closing session ends
//          there and then, Supabase sign-in included.
//      If nothing loads, the closing cookie simply expires.
//   4. Another dashboard tab that is still open hears about the close
//      (BroadcastChannel) and sends an ordinary heartbeat ("activity"),
//      which keeps the session: the admin only closed one of their tabs.
//
// Leaving the page on purpose doesn't count as closing it: a same-tab
// link click (a download, a link to the public site), and the dashboard's
// own sign-out and inactivity sign-out. On phones the dialog usually
// doesn't appear, but the beacon still signs the admin out; the
// 15-minute inactivity sign-out (lib/admin-access.ts) applies regardless.

/** How long a closed tab's session lasts, for a reload to pick it back up. */
export const TAB_CLOSE_GRACE_SECONDS = 30;

/** The BroadcastChannel dashboard tabs use to tell each other one closed. */
export const TAB_CLOSE_CHANNEL = "admin-dashboard-tabs";

export type SessionPing = "activity" | "reload" | "open";
export type SessionPingDecision = "refresh" | "end" | "reject";

const PINGS: readonly SessionPing[] = ["activity", "reload", "open"];

/**
 * The heartbeat's request body, read defensively: SessionTimer's activity
 * pings send none, so anything missing or unknown is ordinary activity.
 */
export function parseSessionPing(body: string): SessionPing {
  try {
    const parsed: unknown = JSON.parse(body);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const reason = (parsed as { reason?: unknown }).reason;
      const known = PINGS.find((p) => p === reason);
      if (known) return known;
    }
  } catch {
    // not JSON: ordinary activity
  }
  return "activity";
}

/**
 * Which ping a freshly loaded dashboard page sends, from
 * PerformanceNavigationTiming.type. Only a reload of the same tab resumes
 * a closing session. A page restored from the back/forward cache counts
 * as "open": pass null for it.
 */
export function pingForPageLoad(navigationType: string | null | undefined): SessionPing {
  return navigationType === "reload" ? "reload" : "open";
}

/** What the heartbeat does with a ping, given the session it found (null: none, or not this user's). */
export function decideSessionPing(session: { closing: boolean } | null, ping: SessionPing): SessionPingDecision {
  if (!session) return "reject";
  if (session.closing && ping === "open") return "end";
  return "refresh";
}

/** Seconds a closing session gets: the grace window, but never past the session's own expiry. */
export function closingSessionTtlSeconds(expMs: number, nowMs: number, graceSeconds: number = TAB_CLOSE_GRACE_SECONDS): number {
  return Math.max(0, Math.min(graceSeconds, Math.floor((expMs - nowMs) / 1000)));
}

/**
 * Whether a click is about to navigate this tab through an ordinary link,
 * so the unload that follows is on purpose. `anchorTarget` is the clicked
 * link's target attribute ("" when it has none), or null when the click
 * wasn't on a link. A click the page already handled (a Next.js <Link>
 * navigates in place and calls preventDefault) doesn't count.
 */
export function opensInThisTab(click: {
  defaultPrevented: boolean;
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  anchorTarget: string | null;
}): boolean {
  if (click.anchorTarget === null || click.defaultPrevented || click.button !== 0) return false;
  if (click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return false;
  return ["", "_self", "_top", "_parent"].includes(click.anchorTarget.trim().toLowerCase());
}
