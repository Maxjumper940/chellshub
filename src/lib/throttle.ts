import { clientAddress } from "@/lib/client-address";
import { clearFailures, isRateLimited, recordFailure } from "@/lib/rate-limit";
import { storageMode } from "@/lib/supabase/env";

type HeaderSource = { get(name: string): string | null };

export const CHECKOUT_LIMIT_MESSAGE =
  "Too many orders from this connection. Please wait 15 minutes, then try again.";
export const LOOKUP_LIMIT_MESSAGE =
  "Too many order lookups from this connection. Please wait a few minutes, then try again.";

export async function isThrottled(keys: string[], limit: number): Promise<boolean> {
  if (storageMode() === "supabase") {
    const limitStore = await import("@/lib/supabase/rate-limit");
    return limitStore.supabaseIsRateLimited(keys, limit);
  }
  return isRateLimited(keys, limit);
}

export async function hit(keys: string[]): Promise<void> {
  if (storageMode() === "supabase") {
    const limitStore = await import("@/lib/supabase/rate-limit");
    await limitStore.supabaseRecordFailure(keys);
    return;
  }
  recordFailure(keys);
}

export async function resetHits(keys: string[]): Promise<void> {
  if (storageMode() === "supabase") {
    const limitStore = await import("@/lib/supabase/rate-limit");
    await limitStore.supabaseClearFailures(keys);
    return;
  }
  clearFailures(keys);
}

export async function overLimit(ipKeys: string[], ipLimit: number, globalKey: string, globalLimit: number): Promise<boolean> {
  return (await isThrottled(ipKeys, ipLimit)) || (await isThrottled([globalKey], globalLimit));
}

export function addressKeys(headerList: HeaderSource, prefix: string): { ipKey: string; globalKey: string } {
  return { ipKey: `${prefix}:${clientAddress(headerList)}`, globalKey: `${prefix}:global` };
}
