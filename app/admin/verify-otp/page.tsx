// app/admin/verify-otp/page.tsx
//
// Only reachable with a valid admin_pending_2fa cookie — proxy.ts
// redirects anyone else to /admin/login before this ever renders. See
// VerifyOtpForm.tsx and app/admin/login/actions.ts for the flow.
//
// Shows the server's own record of the latest login code (where it went,
// until when, or why it couldn't be sent; lib/otp-login.ts
// getLoginCodeView), never the code itself.

import { createClient } from "@/utils/supabase/server";
import { getLoginCodeView, type LoginCodeView } from "@/lib/otp-login";
import VerifyOtpForm from "./VerifyOtpForm";

const DEFAULT_NAME = "Dipak Chatterjee";
const DEFAULT_SUBTITLE = "Admin Dashboard";
const EMPTY_VIEW: LoginCodeView = { recipient: null, code: null, problem: null };

export default async function VerifyOtpPage() {
  const supabase = await createClient();
  const [{ data: settings }, { data: auth }] = await Promise.all([
    supabase.from("site_settings").select("header_name, header_subtitle").eq("id", "default").single(),
    supabase.auth.getUser(),
  ]);

  let view = EMPTY_VIEW;
  if (auth.user) {
    view = await getLoginCodeView(auth.user.id, auth.user.email).catch((err: unknown) => {
      console.error("[otp] could not read the login-code status:", err instanceof Error ? err.message : "unknown error");
      return EMPTY_VIEW;
    });
  }

  return (
    <VerifyOtpForm
      brandName={settings?.header_name || DEFAULT_NAME}
      brandSubtitle={settings?.header_subtitle || DEFAULT_SUBTITLE}
      initialView={view}
    />
  );
}
