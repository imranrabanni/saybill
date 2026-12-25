// 30 AI requests per account per day, counted by the database so it can't be reset from the app.
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

/** Counts one request. False once today's allowance is used up. */
export async function allowAiRequest(supabase: SupabaseClient<Database>): Promise<boolean> {
  const { data, error } = await supabase.rpc("use_ai_request");
  if (error) throw error;
  return data === true;
}

export const LIMIT_REACHED = { ok: false as const, limit: true as const };
