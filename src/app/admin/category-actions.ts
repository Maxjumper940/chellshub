"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import { denyUnless } from "@/lib/auth";
import { createCategory, deleteCategory, moveCategory, renameCategory } from "@/lib/categories";
import { isUuid } from "@/lib/validate";

function refreshShop(): void {
  revalidatePath("/");
  revalidatePath("/shop");
  revalidatePath("/admin");
  revalidatePath("/admin/products");
  revalidatePath("/admin/categories");
}

export async function addCategory(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const denied = await denyUnless("products");
  if (denied) return denied;
  try {
    const saved = await createCategory(String(formData.get("name") ?? ""));
    if (!saved.ok) return saved;
    refreshShop();
    return { ok: true, message: `Added ${saved.category.name}.` };
  } catch (error) {
    console.error("addCategory failed", error);
    return { ok: false, message: "Something went wrong while saving the category. Please try again." };
  }
}

export async function saveCategoryName(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const denied = await denyUnless("products");
  if (denied) return denied;
  const id = String(formData.get("id") ?? "");
  if (!isUuid(id)) return { ok: false, message: "That category could not be found." };
  try {
    const saved = await renameCategory(id, String(formData.get("name") ?? ""));
    if (!saved.ok) return saved;
    refreshShop();
    return { ok: true, message: `Renamed to ${saved.category.name}. The shop link stays the same.` };
  } catch (error) {
    console.error("saveCategoryName failed", error);
    return { ok: false, message: "Something went wrong while renaming. Please try again." };
  }
}

export async function shiftCategory(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const denied = await denyUnless("products");
  if (denied) return denied;
  const id = String(formData.get("id") ?? "");
  const direction = String(formData.get("direction") ?? "");
  if (!isUuid(id) || (direction !== "up" && direction !== "down")) {
    return { ok: false, message: "That category could not be moved." };
  }
  try {
    const moved = await moveCategory(id, direction);
    if (!moved.ok) return moved;
    refreshShop();
    return { ok: true, message: "Order saved." };
  } catch (error) {
    console.error("shiftCategory failed", error);
    return { ok: false, message: "Something went wrong while reordering. Please try again." };
  }
}

export async function removeCategory(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const denied = await denyUnless("products");
  if (denied) return denied;
  const id = String(formData.get("id") ?? "");
  if (!isUuid(id)) return { ok: false, message: "That category could not be found." };
  try {
    const removed = await deleteCategory(id);
    if (!removed.ok) return removed;
    refreshShop();
    return {
      ok: true,
      message: `Removed ${removed.category.name}. Its products are still in the shop, under Uncategorised.`,
    };
  } catch (error) {
    console.error("removeCategory failed", error);
    return { ok: false, message: "Something went wrong while deleting. Please try again." };
  }
}
