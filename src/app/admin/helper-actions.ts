"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import { denyUnlessOwner } from "@/lib/auth";
import { isAdminGoogleEmail } from "@/lib/google";
import { createHelper, getHelper, getHelperByEmail, removeHelper, setHelperPaused, updateHelper } from "@/lib/helpers";
import { normalizeSections } from "@/lib/sections";
import { isUuid, parseEmailAddress, parseHelperName } from "@/lib/validate";

function refreshHelpers(): void {
  revalidatePath("/admin/helpers");
}

function readSections(formData: FormData) {
  return normalizeSections(formData.getAll("sections").map((value) => String(value)));
}

export async function addHelper(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const denied = await denyUnlessOwner();
  if (denied) return denied;

  const email = parseEmailAddress(String(formData.get("email") ?? ""));
  if (!email) return { ok: false, message: "Type the helper's Gmail address." };
  if (isAdminGoogleEmail(email)) {
    return { ok: false, message: "That address is already an owner. Owners can open every section." };
  }

  const name = parseHelperName(String(formData.get("name") ?? ""));
  if (name === null) return { ok: false, message: "The name should be 80 characters or less." };

  const sections = readSections(formData);
  if (sections.length === 0) return { ok: false, message: "Tick at least one section." };

  try {
    const existing = await getHelperByEmail(email);
    if (existing) {
      return { ok: false, message: "That helper is already on the list. Edit their sections below." };
    }
    await createHelper({ email, name, sections });
    refreshHelpers();
    return { ok: true, message: "Added. They can sign in with Google." };
  } catch (error) {
    console.error("addHelper failed", error);
    return { ok: false, message: "Something went wrong. Please try again." };
  }
}

export async function saveHelper(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const denied = await denyUnlessOwner();
  if (denied) return denied;

  const id = String(formData.get("id") ?? "").trim();
  if (!isUuid(id)) return { ok: false, message: "That helper is no longer on the list." };

  const name = parseHelperName(String(formData.get("name") ?? ""));
  if (name === null) return { ok: false, message: "The name should be 80 characters or less." };

  const sections = readSections(formData);
  try {
    const current = await getHelper(id);
    if (!current) return { ok: false, message: "That helper is no longer on the list." };
    const updated = await updateHelper(id, { email: current.email, name, sections });
    if (!updated) return { ok: false, message: "That helper is no longer on the list." };
    refreshHelpers();
    if (sections.length === 0) {
      return { ok: true, message: "Saved. They cannot open the dashboard until you tick a section." };
    }
    return { ok: true, message: "Saved. The change applies the next time they open a page." };
  } catch (error) {
    console.error("saveHelper failed", error);
    return { ok: false, message: "Something went wrong. Please try again." };
  }
}

export async function pauseHelper(id: string, paused: boolean): Promise<ActionResult> {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  if (!isUuid(id)) return { ok: false, message: "That helper is no longer on the list." };

  try {
    const updated = await setHelperPaused(id, paused);
    if (!updated) return { ok: false, message: "That helper is no longer on the list." };
    refreshHelpers();
    return paused
      ? { ok: true, message: "Paused. They cannot open the dashboard until you turn them back on." }
      : { ok: true, message: "Turned back on. Their sections apply the next time they open a page." };
  } catch (error) {
    console.error("pauseHelper failed", error);
    return { ok: false, message: "Something went wrong. Please try again." };
  }
}

export async function deleteHelper(id: string): Promise<ActionResult> {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  if (!isUuid(id)) return { ok: false, message: "That helper is no longer on the list." };

  try {
    const removed = await removeHelper(id);
    if (!removed) return { ok: false, message: "That helper was already removed." };
    refreshHelpers();
    return { ok: true, message: "Removed. They cannot sign in." };
  } catch (error) {
    console.error("deleteHelper failed", error);
    return { ok: false, message: "Something went wrong. Please try again." };
  }
}
