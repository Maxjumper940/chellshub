import { sendPaymentEmails } from "@/lib/email";
import { claimReceipt, markOrderPaid, releaseReceipt } from "@/lib/orders";
import type { ChargeCheck } from "@/lib/payments/assess";

export async function settleVerifiedPayment(charge: ChargeCheck): Promise<
  | { ok: true; code: string }
  | { ok: false; reason: "missing" | "reference" | "provider" | "currency" | "amount" }
> {
  const marked = await markOrderPaid(charge);
  if (!marked.ok) {
    console.error("Payment was not accepted", marked.reason, charge.reference);
    return marked;
  }

  const claimed = await claimReceipt(marked.order.id);
  if (!claimed) return { ok: true, code: marked.order.code };

  try {
    await sendPaymentEmails(claimed);
  } catch (error) {
    console.error("Receipt email failed", error);
    await releaseReceipt(claimed.id);
  }
  return { ok: true, code: marked.order.code };
}
