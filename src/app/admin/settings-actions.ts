"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import { getAccess } from "@/lib/auth";
import { saveWhatsAppNumber } from "@/lib/settings";

export async function saveShopWhatsApp(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const access = await getAccess();
  if (!access) return { ok: false, message: "Please sign in again." };
  if (access.kind !== "owner") return { ok: false, message: "Only the owner can change the WhatsApp number." };

  try {
    const saved = await saveWhatsAppNumber(String(formData.get("whatsapp") ?? ""));
    if (!saved.ok) return saved;
    revalidatePath("/");
    revalidatePath("/shop");
    revalidatePath("/admin/settings");
    return { ok: true, message: `Saved. Ask for price now opens WhatsApp at ${saved.number}.` };
  } catch (error) {
    console.error("saveShopWhatsApp failed", error);
    return { ok: false, message: "The number could not be saved. Please try again." };
  }
}
