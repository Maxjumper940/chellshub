import type { Helper, HelperInput } from "@/lib/helpers";
import { decodeSections } from "@/lib/sections";
import { supabaseAdmin } from "@/lib/supabase/client";

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function mapHelper(row: Record<string, unknown>): Helper {
  return {
    id: text(row.id),
    email: text(row.email).trim().toLowerCase(),
    name: text(row.name),
    sections: decodeSections(row.sections),
    paused: row.paused === true || row.paused === 1,
    createdAt: text(row.created_at),
    updatedAt: text(row.updated_at),
  };
}

export async function listHelpers(): Promise<Helper[]> {
  const { data, error } = await supabaseAdmin()
    .from("helpers")
    .select("*")
    .order("created_at", { ascending: false })
    .order("email", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => mapHelper(row as Record<string, unknown>));
}

export async function getHelperByEmail(email: string): Promise<Helper | null> {
  const { data, error } = await supabaseAdmin()
    .from("helpers")
    .select("*")
    .eq("email", email.trim().toLowerCase())
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? mapHelper(data as Record<string, unknown>) : null;
}

export async function getHelper(id: string): Promise<Helper | null> {
  const { data, error } = await supabaseAdmin().from("helpers").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? mapHelper(data as Record<string, unknown>) : null;
}

export async function createHelper(input: HelperInput): Promise<Helper> {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const { error } = await supabaseAdmin().from("helpers").insert({
    id,
    email: input.email.trim().toLowerCase(),
    name: input.name,
    sections: input.sections,
    paused: false,
    created_at: now,
    updated_at: now,
  });
  if (error) throw new Error(error.message);
  const helper = await getHelper(id);
  if (!helper) throw new Error("Helper was not saved.");
  return helper;
}

export async function updateHelper(id: string, input: HelperInput): Promise<Helper | null> {
  const existing = await getHelper(id);
  if (!existing) return null;
  const { error } = await supabaseAdmin()
    .from("helpers")
    .update({
      name: input.name,
      sections: input.sections,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
  return getHelper(id);
}

export async function setHelperPaused(id: string, paused: boolean): Promise<Helper | null> {
  const existing = await getHelper(id);
  if (!existing) return null;
  const { error } = await supabaseAdmin()
    .from("helpers")
    .update({ paused, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(error.message);
  return getHelper(id);
}

export async function removeHelper(id: string): Promise<boolean> {
  const existing = await getHelper(id);
  if (!existing) return false;
  const { error } = await supabaseAdmin().from("helpers").delete().eq("id", id);
  if (error) throw new Error(error.message);
  return true;
}
