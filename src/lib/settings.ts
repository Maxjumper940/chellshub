import { storageMode } from "@/lib/supabase/env";
import { parsePhone } from "@/lib/validate";
import { DEFAULT_WHATSAPP_NUMBER } from "@/lib/whatsapp";

export const WHATSAPP_META_KEY = "whatsapp_number";

async function readMeta(key: string): Promise<string | null> {
  if (storageMode() === "supabase") {
    const { supabaseAdmin } = await import("@/lib/supabase/client");
    const { data, error } = await supabaseAdmin().from("app_meta").select("value").eq("key", key).maybeSingle();
    if (error) throw new Error(error.message);
    return typeof data?.value === "string" ? data.value : null;
  }
  const { getDb } = await import("@/lib/db");
  const row = getDb().prepare("SELECT value FROM app_meta WHERE key = ?").get(key);
  return typeof row?.value === "string" ? row.value : null;
}

async function writeMeta(key: string, value: string): Promise<void> {
  if (storageMode() === "supabase") {
    const { supabaseAdmin } = await import("@/lib/supabase/client");
    const { error } = await supabaseAdmin().from("app_meta").upsert({ key, value });
    if (error) throw new Error(error.message);
    return;
  }
  const { getDb } = await import("@/lib/db");
  getDb().prepare("INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(key, value);
}

export async function getWhatsAppNumber(): Promise<string> {
  const stored = await readMeta(WHATSAPP_META_KEY);
  return (stored && parsePhone(stored)) || DEFAULT_WHATSAPP_NUMBER;
}

export async function saveWhatsAppNumber(raw: string): Promise<{ ok: true; number: string } | { ok: false; message: string }> {
  const number = parsePhone(raw);
  if (!number) {
    return { ok: false, message: "Type a WhatsApp number with the country code, such as +2349067998885." };
  }
  await writeMeta(WHATSAPP_META_KEY, number);
  return { ok: true, number };
}
