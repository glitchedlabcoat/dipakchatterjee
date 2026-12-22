// lib/admin-guard.ts
//
// Every Server Action is a public POST endpoint regardless of which page
// renders the form that calls it — the (protected) layout's redirect is a
// render-time check, not a security boundary. Call one of these first in
// every admin mutation so the check is enforced server-side, independent
// of UI.
//
// Two tiers: requireAdmin() just requires being a recognized profile —
// ADMIN and USER both get full content/settings edit access, and both
// can add new users. requireOwner() is strictly the single ADMIN
// account — deleting a user and transferring the ADMIN role stay
// owner-only. See the redefined is_admin() SQL function
// (supabase/migrations/20260917000000_simplify_to_two_tier_roles.sql)
// for the database-side half of this same split.
//
// All three also require a live dashboard session: the signed
// admin_otp_session cookie (lib/otp-session.ts), which ends after 15
// minutes without activity. A Supabase sign-in lasts for days, so an old
// tab must not keep saving changes after the inactivity sign-out
// (lib/admin-access.ts). Until v1.25.1 actions checked the Supabase
// sign-in only.

import { cookies } from "next/headers";
import { createClient } from "@/utils/supabase/server";
import { hasActiveAdminSession } from "@/lib/admin-access";
import { OTP_SESSION_COOKIE, verifyOtpSessionToken } from "@/lib/otp-session";

export const SESSION_EXPIRED_MESSAGE = "Your session ended after 15 minutes without activity. Please sign in again.";

async function requireDashboardSession(userId: string) {
  const cookieStore = await cookies();
  const session = verifyOtpSessionToken(cookieStore.get(OTP_SESSION_COOKIE)?.value);
  if (!hasActiveAdminSession(userId, session?.userId ?? null)) throw new Error(SESSION_EXPIRED_MESSAGE);
}

export async function requireAdmin() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new Error("Unauthorized");
  await requireDashboardSession(user.id);

  const { data: profile } = await supabase.from("profiles").select("id").eq("id", user.id).single();

  if (!profile) throw new Error("Forbidden");

  return { supabase, user };
}

/**
 * Strictly the single ADMIN account. Use this for the two actions that
 * stay owner-only: deleting a user and transferring the ADMIN role.
 * Everything else (including creating a user) uses requireAdmin(),
 * which any USER also passes.
 */
export async function requireOwner() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new Error("Unauthorized");
  await requireDashboardSession(user.id);

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_admin")
    .eq("id", user.id)
    .single();

  if (!profile?.is_admin) throw new Error("Forbidden");

  return { supabase, user };
}

/**
 * Like requireAdmin(), but also returns the profile row — e.g. for
 * editing your own contact info. Callers still need to check
 * `profile.is_admin` themselves before allowing anything scoped to
 * *another* user's data.
 */
export async function requireProfile() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new Error("Unauthorized");
  await requireDashboardSession(user.id);

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_admin, email")
    .eq("id", user.id)
    .single();

  if (!profile) throw new Error("Forbidden");

  return { supabase, user, profile };
}
