"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { isOrderStatus, setOrderStatus } from "@/lib/orders";
import { isUuid } from "@/lib/validate";

export async function updateOrderStatus(formData: FormData): Promise<void> {
  const session = await getSession();
  if (!session) redirect("/admin/login");

  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (isUuid(id) && isOrderStatus(status)) {
    await setOrderStatus(id, status);
    revalidatePath("/admin/orders");
  }
}
