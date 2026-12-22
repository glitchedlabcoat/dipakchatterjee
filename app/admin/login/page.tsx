// app/admin/login/page.tsx
//
// Server wrapper so the brand name/subtitle (Settings -> Header &
// footer branding, same fields the public site header uses) can be
// fetched before render — LoginForm.tsx itself is a client component
// (it needs the browser Supabase client for signInWithPassword).
//
// ?signed_out=tab_closed comes from components/admin/TabCloseGuard.tsx
// after the dashboard was reopened from a closed tab; it only picks one
// of the fixed notices below, nothing from the URL is shown.

import { createClient } from "@/utils/supabase/server";
import LoginForm from "./LoginForm";

const DEFAULT_NAME = "Dipak Chatterjee";
const DEFAULT_SUBTITLE = "Admin Dashboard";

const NOTICES: Record<string, string> = {
  tab_closed: "You were signed out because the dashboard tab was closed. Please sign in again.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { signed_out: signedOut } = await searchParams;
  const notice = typeof signedOut === "string" && Object.hasOwn(NOTICES, signedOut) ? NOTICES[signedOut] : null;

  const supabase = await createClient();
  const { data: settings } = await supabase
    .from("site_settings")
    .select("header_name, header_subtitle")
    .eq("id", "default")
    .single();

  return (
    <LoginForm
      brandName={settings?.header_name || DEFAULT_NAME}
      brandSubtitle={settings?.header_subtitle || DEFAULT_SUBTITLE}
      notice={notice}
    />
  );
}
