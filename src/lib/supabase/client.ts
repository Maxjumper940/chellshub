import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseServiceRoleKey, supabaseUrl } from "@/lib/supabase/env";

const globalForSupabase = globalThis as unknown as { chellshubSupabase?: SupabaseClient };

export function supabaseAdmin(): SupabaseClient {
  if (!globalForSupabase.chellshubSupabase) {
    globalForSupabase.chellshubSupabase = createClient(supabaseUrl(), supabaseServiceRoleKey(), {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  }
  return globalForSupabase.chellshubSupabase;
}
