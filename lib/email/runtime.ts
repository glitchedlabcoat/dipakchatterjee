// lib/email/runtime.ts
//
// Production wiring: the Supabase-backed store plus Brevo, the only
// provider (lib/email/transport.ts). `send` is null while BREVO_API_KEY
// is unset, so nothing is sent. Server-only (it creates the
// service-role client).

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import { createServiceClient } from "@/utils/supabase/admin";
import { getSender } from "@/lib/email/transport";
import { createSupabaseEmailStore } from "@/lib/email/store";
import type { DispatchDeps } from "@/lib/email/dispatch";

/** Pass an existing service-role client to reuse it. */
export function createEmailRuntime(serviceClient?: SupabaseClient<Database>): DispatchDeps {
  return {
    store: createSupabaseEmailStore(serviceClient ?? createServiceClient()),
    send: getSender(),
  };
}
