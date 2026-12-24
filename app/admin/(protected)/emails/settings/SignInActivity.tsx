// app/admin/(protected)/emails/settings/SignInActivity.tsx
//
// "Sign-in codes": the latest 2FA events from admin_login_events, so an
// administrator can see whether Brevo accepted each login code, why one
// wasn't sent, and every recovery code issued or used. Server component;
// reads through the service role after requireAdmin() (the table has no
// client policies). Never shows a code or a full address: the account is
// shown masked, as stored.

import { CircleAlert } from "lucide-react";
import { requireAdmin } from "@/lib/admin-guard";
import { createServiceClient } from "@/utils/supabase/admin";
import { maskEmail } from "@/lib/email/address";
import { isLoginEventProblem, loginEventDetail, loginEventLabel, type LoginEventRow } from "@/lib/admin-login-events";
import { formatWhen } from "../shared";

const SHOWN = 25;

export default async function SignInActivity() {
  await requireAdmin();
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("admin_login_events")
    .select("id, created_at, user_id, event, recipient_masked, provider_message_id, detail")
    .order("created_at", { ascending: false })
    .limit(SHOWN);

  const rows = (data ?? []) as LoginEventRow[];
  const ids = [...new Set(rows.map((r) => r.user_id).filter((id): id is string => Boolean(id)))];
  const { data: profiles } = ids.length
    ? await supabase.from("profiles").select("id, email").in("id", ids)
    : { data: [] as { id: string; email: string | null }[] };
  const who = new Map((profiles ?? []).map((p) => [p.id, p.email ? maskEmail(p.email) : "an admin"]));

  return (
    <div className="bg-white border border-line rounded-xl p-6 md:p-8 mb-6">
      <p className="text-sm font-semibold text-navy-900">Sign-in codes (2FA)</p>
      <p className="text-xs text-ink-400 mt-1 mb-4">
        Whether Brevo accepted each admin login code, why one wasn&apos;t sent, and every recovery code issued or used. Codes
        themselves are never stored. If codes can&apos;t be delivered, the owner can issue a one-time recovery code (see{" "}
        <code className="text-[11px]">docs/email-system.md</code>, &ldquo;If login codes don&apos;t arrive&rdquo;).
      </p>
      {error ? (
        <p className="text-sm text-ink-600">The sign-in record isn&apos;t available yet (database update 20261224000000 not applied).</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-ink-400">No sign-in codes recorded yet.</p>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((row) => {
            const detail = loginEventDetail(row);
            const problem = isLoginEventProblem(row.event);
            return (
              <li key={row.id} className="py-2.5 text-sm flex gap-2">
                {problem ? (
                  <CircleAlert className="w-4 h-4 text-saffron-600 mt-0.5 shrink-0" aria-hidden="true" />
                ) : (
                  <span className="w-4 shrink-0" aria-hidden="true" />
                )}
                <div className="min-w-0">
                  <p>
                    <span className="font-medium text-navy-900">{loginEventLabel(row.event)}</span>
                    <span className="text-ink-600">
                      {" "}
                      &mdash; {row.recipient_masked ?? (row.user_id ? who.get(row.user_id) ?? "a removed admin" : "a removed admin")},{" "}
                      {formatWhen(row.created_at)}
                    </span>
                  </p>
                  {detail && <p className="text-xs text-ink-400 break-words">{detail}</p>}
                  {row.provider_message_id && (
                    <p className="text-[11px] text-ink-400 break-all">Brevo message id: {row.provider_message_id}</p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
