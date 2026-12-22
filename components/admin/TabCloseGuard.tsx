// components/admin/TabCloseGuard.tsx
//
// Closing the dashboard tab signs the admin out, after the browser's own
// "Leave site?" warning. The whole design (and why a reload keeps the
// session) is in lib/admin-tab-close.ts; this is the browser half:
//
//   - beforeunload: ask before the tab closes, reloads or leaves.
//   - pagehide: the admin left anyway, so beacon
//     /api/admin/session-close and tell the other dashboard tabs.
//   - first load, and a page restored from the back/forward cache: one
//     heartbeat saying how the page was opened; if the server ended the
//     session, go to the login page, which says why.
//   - another tab closed: send an ordinary heartbeat shortly after, so
//     this still-open tab keeps the session.
//
// Rendered once by the protected dashboard layout. Renders nothing.

"use client";

import { useEffect } from "react";
import { TAB_CLOSE_CHANNEL, opensInThisTab, pingForPageLoad, type SessionPing } from "@/lib/admin-tab-close";

// Wait this long after a page load before checking in, so a reload's
// close beacon (sent as the old page unloaded) reaches the server first.
const LOAD_CHECK_DELAY_MS = 1000;
// Same idea for the other tabs: the closing tab's beacon goes first.
const PEER_PING_DELAY_MS = 1500;
// A link click navigates (or starts a download) within this long; past
// it, a close is a close again.
const LINK_NAVIGATION_WINDOW_MS = 2000;

// Module state, shared with disarmTabCloseGuard() below. One dashboard
// layout per page, so one guard per page.
let disarmed = false;
let leavingByLinkUntil = 0;
let loadChecked = false;

/**
 * Stop warning about and reporting the next unload: call it right before
 * the dashboard navigates away on its own after the session is already
 * over (sign-out, inactivity sign-out).
 */
export function disarmTabCloseGuard() {
  disarmed = true;
}

function leavingOnPurpose() {
  return disarmed || Date.now() < leavingByLinkUntil;
}

function sendPing(reason: SessionPing) {
  return fetch("/api/admin/heartbeat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reason }),
    cache: "no-store",
  });
}

function goToLogin(endedByClose: boolean) {
  disarmed = true;
  // Hard navigation, matching SignOutButton.tsx: the login page re-reads cookies fresh.
  window.location.assign(endedByClose ? "/admin/login?signed_out=tab_closed" : "/admin/login");
}

export default function TabCloseGuard() {
  useEffect(() => {
    const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(TAB_CLOSE_CHANNEL);
    let loadTimer: ReturnType<typeof setTimeout> | undefined;
    let peerTimer: ReturnType<typeof setTimeout> | undefined;

    async function checkIn(reason: SessionPing) {
      try {
        const res = await sendPing(reason);
        if (res.status === 401) {
          const body = (await res.json().catch(() => null)) as { ended?: boolean } | null;
          goToLogin(body?.ended === true);
        }
      } catch {
        // Offline for a moment: the 15-minute checks still apply.
      }
    }

    if (!loadChecked) {
      const entry = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
      const reason = pingForPageLoad(entry?.type);
      // Marked done only when it runs: React's development double-mount
      // clears the first timer in the cleanup below.
      loadTimer = setTimeout(() => {
        loadChecked = true;
        void checkIn(reason);
      }, LOAD_CHECK_DELAY_MS);
    }

    function handleClick(e: MouseEvent) {
      const anchor = e.target instanceof Element ? e.target.closest("a[href]") : null;
      const leaving = opensInThisTab({
        defaultPrevented: e.defaultPrevented,
        button: e.button,
        metaKey: e.metaKey,
        ctrlKey: e.ctrlKey,
        shiftKey: e.shiftKey,
        altKey: e.altKey,
        anchorTarget: anchor ? (anchor.getAttribute("target") ?? "") : null,
      });
      if (leaving) leavingByLinkUntil = Date.now() + LINK_NAVIGATION_WINDOW_MS;
    }

    function handleSubmit(e: SubmitEvent) {
      // A form the page didn't handle itself posts the whole page away.
      if (!e.defaultPrevented) leavingByLinkUntil = Date.now() + LINK_NAVIGATION_WINDOW_MS;
    }

    function handleBeforeUnload(e: BeforeUnloadEvent) {
      if (leavingOnPurpose()) return;
      // The browser shows its own "Leave site?" dialog; pages can't
      // change its wording.
      e.preventDefault();
      e.returnValue = "";
    }

    function handlePageHide() {
      if (leavingOnPurpose()) return;
      navigator.sendBeacon("/api/admin/session-close");
      channel?.postMessage("closed");
    }

    function handlePageShow(e: PageTransitionEvent) {
      // Back into the dashboard from the back/forward cache: like opening it.
      if (e.persisted) void checkIn(pingForPageLoad(null));
    }

    function handlePeerClosed() {
      clearTimeout(peerTimer);
      peerTimer = setTimeout(() => {
        if (!disarmed) void sendPing("activity").catch(() => {});
      }, PEER_PING_DELAY_MS);
    }

    // Bubble phase on window: React (and Next.js <Link>) have already
    // handled the event by then, so defaultPrevented is final.
    window.addEventListener("click", handleClick);
    window.addEventListener("submit", handleSubmit);
    window.addEventListener("beforeunload", handleBeforeUnload);
    window.addEventListener("pagehide", handlePageHide);
    window.addEventListener("pageshow", handlePageShow);
    channel?.addEventListener("message", handlePeerClosed);

    return () => {
      clearTimeout(loadTimer);
      clearTimeout(peerTimer);
      window.removeEventListener("click", handleClick);
      window.removeEventListener("submit", handleSubmit);
      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.removeEventListener("pagehide", handlePageHide);
      window.removeEventListener("pageshow", handlePageShow);
      channel?.removeEventListener("message", handlePeerClosed);
      channel?.close();
    };
  }, []);

  return null;
}
