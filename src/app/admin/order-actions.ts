"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAccess } from "@/lib/auth";
import { sectionAllowed } from "@/lib/access";
import { isOrderStatus, setOrderStatus } from "@/lib/orders";
import { sectionHome } from "@/lib/sections";
import { isUuid } from "@/lib/validate";

export async function updateOrderStatus(formData: FormData): Promise<void> {
  const access = await getAccess();
  if (!access) redirect("/admin/login");
  if (!sectionAllowed(access, "orders")) redirect(sectionHome(access.sections));

  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (isUuid(id) && isOrderStatus(status)) {
    await setOrderStatus(id, status);
    revalidatePath("/admin/orders");
    revalidatePath("/admin");
  }
}
