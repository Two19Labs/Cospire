import "server-only";

import { createServerSupabaseClient } from "@/shared/db/supabase/server";

// Whether the signed-in account has an authenticator app set up.
export async function hasTwoStep(): Promise<boolean> {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error) throw new Error(`Unable to read two-step login: ${error.message}`);
  return data.totp.length > 0;
}
