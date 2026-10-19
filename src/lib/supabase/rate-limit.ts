import { supabaseAdmin } from "@/lib/supabase/client";

const WINDOW_MS = 15 * 60 * 1000;

type Attempt = { failure_count: number; reset_at: string };

function stillOpen(row: Attempt, now: number): boolean {
  return new Date(row.reset_at).getTime() > now;
}

export async function supabaseIsRateLimited(keys: string[], limit: number): Promise<boolean> {
  const { data, error } = await supabaseAdmin()
    .from("login_attempts")
    .select("failure_count, reset_at")
    .in("attempt_key", keys);
  if (error) {
    console.error("Could not read login attempts", error.message);
    return false;
  }
  const now = Date.now();
  return (data ?? []).some((row) => stillOpen(row as Attempt, now) && (row as Attempt).failure_count >= limit);
}

export async function supabaseRecordFailure(keys: string[]): Promise<void> {
  const supabase = supabaseAdmin();
  const now = Date.now();
  for (const key of keys) {
    const { data, error } = await supabase
      .from("login_attempts")
      .select("failure_count, reset_at")
      .eq("attempt_key", key)
      .maybeSingle();
    if (error) {
      console.error("Could not record a login attempt", error.message);
      continue;
    }
    const current = data as Attempt | null;
    if (!current || !stillOpen(current, now)) {
      const { error: upsertError } = await supabase.from("login_attempts").upsert({
        attempt_key: key,
        failure_count: 1,
        reset_at: new Date(now + WINDOW_MS).toISOString(),
      });
      if (upsertError) console.error("Could not record a login attempt", upsertError.message);
      continue;
    }
    const { error: updateError } = await supabase
      .from("login_attempts")
      .update({ failure_count: current.failure_count + 1 })
      .eq("attempt_key", key);
    if (updateError) console.error("Could not record a login attempt", updateError.message);
  }
}

export async function supabaseClearFailures(keys: string[]): Promise<void> {
  const { error } = await supabaseAdmin().from("login_attempts").delete().in("attempt_key", keys);
  if (error) console.error("Could not clear login attempts", error.message);
}
