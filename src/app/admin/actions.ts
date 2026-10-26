"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "@/lib/action-result";
import { clearSession, createSession, denyUnless } from "@/lib/auth";
import { deleteStoredImage, storePhoto } from "@/lib/images";
import { formatNaira, nairaToKobo } from "@/lib/money";
import { authConfigError, verifyPassword } from "@/lib/password";
import { DescriptionNotReadyError, createProduct, getProduct, removeProduct, updateProduct } from "@/lib/products";
import { getCategory } from "@/lib/categories";
import { clearFailures, isRateLimited, recordFailure } from "@/lib/rate-limit";
import { storageMode } from "@/lib/supabase/env";
import { isUuid, parseProductDescription, parseProductName } from "@/lib/validate";

async function attemptsLimited(keys: string[]): Promise<boolean> {
  if (storageMode() === "supabase") {
    const limit = await import("@/lib/supabase/rate-limit");
    return (await limit.supabaseIsRateLimited([keys[0], keys[1]], 10)) || (await limit.supabaseIsRateLimited([keys[2]], 40));
  }
  return isRateLimited([keys[0], keys[1]], 10) || isRateLimited([keys[2]], 40);
}

async function noteFailure(keys: string[]): Promise<void> {
  if (storageMode() === "supabase") {
    const limit = await import("@/lib/supabase/rate-limit");
    await limit.supabaseRecordFailure(keys);
    return;
  }
  recordFailure(keys);
}

async function noteSuccess(keys: string[]): Promise<void> {
  if (storageMode() === "supabase") {
    const limit = await import("@/lib/supabase/rate-limit");
    await limit.supabaseClearFailures(keys);
    return;
  }
  clearFailures(keys);
}

async function attemptKeys(username: string): Promise<string[]> {
  const headerList = await headers();
  const forwarded = headerList.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || headerList.get("x-real-ip") || "local";
  return [`ip:${ip}`, `user:${username.trim().toLowerCase()}`, "global"];
}

function refreshShop(): void {
  revalidatePath("/");
  revalidatePath("/shop");
  revalidatePath("/admin");
  revalidatePath("/admin/products");
  revalidatePath("/admin/categories");
}

export async function login(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const setupError = authConfigError();
  if (setupError) return { ok: false, message: setupError };

  const username = String(formData.get("username") ?? "");
  const password = String(formData.get("password") ?? "");
  const keys = await attemptKeys(username);
  const limited = await attemptsLimited(keys);
  if (limited) {
    return { ok: false, message: "Too many tries. Please wait 15 minutes, then try again." };
  }

  const ok = await verifyPassword(username, password);
  if (!ok) {
    await noteFailure(keys);
    return { ok: false, message: "That username or password is not right." };
  }

  await noteSuccess(keys);
  await createSession(username.trim());
  redirect("/admin");
}

export async function logout(): Promise<void> {
  await clearSession();
  redirect("/admin/login");
}

export async function saveProduct(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const denied = await denyUnless("products");
  if (denied) return denied;

  const id = String(formData.get("id") ?? "").trim();
  const name = parseProductName(String(formData.get("name") ?? ""));
  if (!name) return { ok: false, message: "Type a product name, up to 80 characters." };

  const description = parseProductDescription(String(formData.get("description") ?? ""));
  if (description === null) return { ok: false, message: "Keep the description to 1000 characters or fewer." };

  const unpriced = formData.get("unpriced") === "on";
  const priceKobo = unpriced ? null : nairaToKobo(String(formData.get("price") ?? ""));
  if (!unpriced && priceKobo === null) {
    return { ok: false, message: "Type a price in naira, such as 1500 or 1500.50, or tick No price yet." };
  }

  const categoryRaw = String(formData.get("category") ?? "").trim();
  let categoryId: string | null = null;
  if (categoryRaw) {
    if (!isUuid(categoryRaw) || !(await getCategory(categoryRaw))) {
      return { ok: false, message: "Choose a category from the list, or leave it as Uncategorised." };
    }
    categoryId = categoryRaw;
  }

  const photo = formData.get("photo");
  const hasPhoto = photo instanceof File && photo.size > 0;

  try {
    if (id) {
      if (!isUuid(id) || !(await getProduct(id))) {
        return { ok: false, message: "That product is no longer on the shelf." };
      }
      let imageFile: string | undefined;
      if (hasPhoto && photo instanceof File) {
        const saved = await storePhoto(photo);
        if ("error" in saved) return { ok: false, message: saved.error };
        imageFile = saved.file;
      }
      const updated = await updateProduct(id, { name, description, priceKobo, imageFile, categoryId });
      if (!updated) {
        if (imageFile) await deleteStoredImage(imageFile);
        return { ok: false, message: "That product is no longer on the shelf." };
      }
      refreshShop();
      return { ok: true, message: "Saved. The shop page shows this change now." };
    }

    if (!hasPhoto || !(photo instanceof File)) {
      return { ok: false, message: "Add a photo. You can take one or choose one from your gallery." };
    }
    const saved = await storePhoto(photo);
    if ("error" in saved) return { ok: false, message: saved.error };
    try {
      await createProduct({ name, description, priceKobo, imageFile: saved.file, categoryId });
    } catch (error) {
      deleteStoredImage(saved.file);
      throw error;
    }
    refreshShop();
    return { ok: true, message: "Saved. It is on the shop page now." };
  } catch (error) {
    if (error instanceof DescriptionNotReadyError) {
      return {
        ok: false,
        message: "Descriptions need the latest database update. Run npm run db:setup, or save without a description for now.",
      };
    }
    console.error("saveProduct failed", error);
    return { ok: false, message: "Something went wrong while saving. Please try again." };
  }
}

export async function setProductPrice(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const denied = await denyUnless("products");
  if (denied) return denied;

  const id = String(formData.get("id") ?? "").trim();
  if (!isUuid(id)) return { ok: false, message: "That product could not be found." };
  const existing = await getProduct(id);
  if (!existing) return { ok: false, message: "That product is no longer on the shelf." };

  const priceKobo = nairaToKobo(String(formData.get("price") ?? ""));
  if (priceKobo === null) {
    return { ok: false, message: "Type a price in naira, such as 1500 or 1500.50." };
  }

  try {
    const updated = await updateProduct(id, {
      name: existing.name,
      priceKobo,
      categoryId: existing.categoryId,
    });
    if (!updated) return { ok: false, message: "That product is no longer on the shelf." };
    refreshShop();
    if (existing.priceKobo !== null) {
      return { ok: true, message: `Saved. ${existing.name} now costs ${formatNaira(priceKobo)}.` };
    }
    return { ok: true, message: `Saved. ${existing.name} now shows its price and can be added to the cart.` };
  } catch (error) {
    console.error("setProductPrice failed", error);
    return { ok: false, message: "Something went wrong while saving. Please try again." };
  }
}

export async function deleteProduct(id: string): Promise<ActionResult> {
  const denied = await denyUnless("products");
  if (denied) return denied;
  if (!isUuid(id)) return { ok: false, message: "That product could not be found." };

  try {
    const removed = await removeProduct(id);
    if (!removed) return { ok: false, message: "That product was already removed." };
    refreshShop();
    return { ok: true, message: "Deleted. It has been removed from the shop." };
  } catch (error) {
    console.error("deleteProduct failed", error);
    return { ok: false, message: "Something went wrong while deleting. Please try again." };
  }
}
