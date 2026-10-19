"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "@/lib/action-result";
import { clearSession, createSession, getSession } from "@/lib/auth";
import { deleteStoredImage, storePhoto } from "@/lib/images";
import { nairaToKobo } from "@/lib/money";
import { authConfigError, verifyPassword } from "@/lib/password";
import { createProduct, getProduct, removeProduct, updateProduct } from "@/lib/products";
import { clearFailures, isRateLimited, recordFailure } from "@/lib/rate-limit";
import { isUuid, parseProductName } from "@/lib/validate";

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
}

export async function login(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const setupError = authConfigError();
  if (setupError) return { ok: false, message: setupError };

  const username = String(formData.get("username") ?? "");
  const password = String(formData.get("password") ?? "");
  const keys = await attemptKeys(username);
  const limited = isRateLimited([keys[0], keys[1]], 10) || isRateLimited([keys[2]], 40);
  if (limited) {
    return { ok: false, message: "Too many tries. Please wait 15 minutes, then try again." };
  }

  const ok = await verifyPassword(username, password);
  if (!ok) {
    recordFailure(keys);
    return { ok: false, message: "That username or password is not right." };
  }

  clearFailures(keys);
  await createSession(username.trim());
  redirect("/admin");
}

export async function logout(): Promise<void> {
  await clearSession();
  redirect("/admin/login");
}

export async function saveProduct(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, message: "Please sign in again." };

  const id = String(formData.get("id") ?? "").trim();
  const name = parseProductName(String(formData.get("name") ?? ""));
  if (!name) return { ok: false, message: "Type a product name, up to 80 characters." };

  const priceKobo = nairaToKobo(String(formData.get("price") ?? ""));
  if (priceKobo === null) {
    return { ok: false, message: "Type a price in naira, such as 1500 or 1500.50." };
  }

  const photo = formData.get("photo");
  const hasPhoto = photo instanceof File && photo.size > 0;

  try {
    if (id) {
      if (!isUuid(id) || !getProduct(id)) {
        return { ok: false, message: "That product is no longer on the shelf." };
      }
      let imageFile: string | undefined;
      if (hasPhoto && photo instanceof File) {
        const saved = await storePhoto(photo);
        if ("error" in saved) return { ok: false, message: saved.error };
        imageFile = saved.file;
      }
      const updated = updateProduct(id, { name, priceKobo, imageFile });
      if (!updated) {
        if (imageFile) deleteStoredImage(imageFile);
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
      createProduct({ name, priceKobo, imageFile: saved.file });
    } catch (error) {
      deleteStoredImage(saved.file);
      throw error;
    }
    refreshShop();
    return { ok: true, message: "Saved. It is on the shop page now." };
  } catch (error) {
    console.error("saveProduct failed", error);
    return { ok: false, message: "Something went wrong while saving. Please try again." };
  }
}

export async function deleteProduct(id: string): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, message: "Please sign in again." };
  if (!isUuid(id)) return { ok: false, message: "That product could not be found." };

  try {
    const removed = removeProduct(id);
    if (!removed) return { ok: false, message: "That product was already removed." };
    refreshShop();
    return { ok: true, message: "Deleted. It has been removed from the shop." };
  } catch (error) {
    console.error("deleteProduct failed", error);
    return { ok: false, message: "Something went wrong while deleting. Please try again." };
  }
}
