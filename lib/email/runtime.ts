// lib/email/runtime.ts
//
// Production wiring: the Supabase-backed store plus the configured
// provider (Brevo while BREVO_API_KEY is set, otherwise Resend; see
// lib/email/transport.ts). Fetching received mail stays on Resend: the
// Inbox is turned off and has no Brevo equivalent wired up (see
// docs/email-system.md). Server-only (it creates the service-role client).

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import { createServiceClient } from "@/utils/supabase/admin";
import { getResendApiKey } from "@/lib/email/config";
import { getReceivedEmail } from "@/lib/email/resend";
import { getTransport } from "@/lib/email/transport";
import { createSupabaseEmailStore } from "@/lib/email/store";
import type { DispatchDeps } from "@/lib/email/dispatch";

/** Pass an existing service-role client to reuse it. */
export function createEmailRuntime(serviceClient?: SupabaseClient<Database>): DispatchDeps {
  const transport = getTransport();
  const resendKey = getResendApiKey();
  return {
    store: createSupabaseEmailStore(serviceClient ?? createServiceClient()),
    send: transport ? transport.send : null,
    provider: transport?.provider,
    idempotentRetries: transport ? transport.idempotentRetries : true,
    fetchReceived: resendKey ? (id) => getReceivedEmail(resendKey, id) : null,
  };
}
