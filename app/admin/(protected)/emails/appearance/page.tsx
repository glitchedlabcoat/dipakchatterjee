// app/admin/(protected)/emails/appearance/page.tsx
//
// How every email the site sends looks: the logo (the site's DC icon by
// default, or an uploaded one), colours, a shared footer line and a
// website link (lib/email/appearance.ts), with a live preview
// of each kind of email. Every dashboard administrator can use it, like
// the rest of Emails (saveEmailAppearance checks requireAdmin() again).
// Reads go through the signed-in user's client, so email_settings' admin
// read policy applies. Sender, recipients and sending itself are
// untouched here: they're in Email settings, and Brevo still sends
// everything.

import type { Metadata } from "next";
import { createClient } from "@/utils/supabase/server";
import { brandNameOf, settingsFromRow } from "@/lib/email/settings";
import { SITE_URL } from "@/lib/site-url";
import EmailsHeader from "../EmailsHeader";
import { MigrationNotice, Notice, isMissingTable } from "../shared";
import EmailAppearanceForm from "./EmailAppearanceForm";

export const metadata: Metadata = {
  title: "Email appearance - Emails | Dipak Chatterjee",
};

export default async function EmailAppearancePage() {
  const supabase = await createClient();
  const [{ data: row, error }, { data: site }] = await Promise.all([
    supabase.from("email_settings").select("*").eq("id", "default").maybeSingle(),
    supabase.from("site_settings").select("office_email, office_address").eq("id", "default").maybeSingle(),
  ]);

  const missingTable = isMissingTable(error);
  const settings = settingsFromRow(row ?? null);
  // A row read before supabase/migrations/20261223010000_email_appearance.sql
  // is applied has no appearance_* columns: emails keep the original look
  // and saving would fail, so the form stays read-only until then.
  const missingColumns = !missingTable && row != null && !("appearance_show_brand_name" in row);
  // Before 20261223020000_email_logo_controls.sql the logo is always on, at
  // the left: everything else can be saved, those two controls can't.
  const missingLogoControls = !missingTable && !missingColumns && row != null && !("appearance_logo_enabled" in row);

  return (
    <div>
      <EmailsHeader
        active="appearance"
        title="Email appearance"
        description="The logo, colours and footer of every email the website sends."
      />

      {missingTable && <MigrationNotice />}
      {missingColumns && (
        <Notice tone="warn" title="Database update needed">
          <p>
            Email appearance needs a database change that hasn&apos;t been applied yet:{" "}
            <code className="text-xs">supabase/migrations/20261223010000_email_appearance.sql</code>. Until it is, every
            email keeps its original look and this page can only preview it.
          </p>
        </Notice>
      )}
      {missingLogoControls && (
        <Notice tone="warn" title="Database update needed for two logo settings">
          <p>
            Turning the logo off and centring it need a database change that hasn&apos;t been applied yet:{" "}
            <code className="text-xs">supabase/migrations/20261223020000_email_logo_controls.sql</code>. Until it is, the
            logo stays on, at the left. Everything else on this page can be saved.
          </p>
        </Notice>
      )}

      <EmailAppearanceForm
        initial={settings.appearance}
        canEdit={!missingTable && !missingColumns}
        logoControlsReady={!missingLogoControls}
        brandName={brandNameOf(settings)}
        office={{ email: site?.office_email?.trim() || null, address: site?.office_address?.trim() || null }}
        siteUrl={SITE_URL}
        timeZone={settings.schedule.timezone}
      />
    </div>
  );
}
