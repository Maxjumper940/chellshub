import { emailConfigured } from "@/lib/payments/config";
import { renderOwnerNoticeHtml, renderReceiptHtml } from "@/lib/receipt";
import type { ShopOrder } from "@/lib/orders";

function clean(value: string | undefined): string {
  return (value ?? "").trim().replace(/^["']|["']$/g, "");
}

async function sendEmail(to: string, subject: string, html: string): Promise<void> {
  const key = clean(process.env.RESEND_API_KEY);
  const from = clean(process.env.EMAIL_FROM);
  if (!key || !from || !to) return;
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from, to: [to], subject, html }),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Resend returned ${response.status} ${detail.slice(0, 200)}`);
  }
}

export async function sendPaymentEmails(order: ShopOrder): Promise<void> {
  if (!emailConfigured()) {
    console.log("Receipt email skipped: set RESEND_API_KEY and EMAIL_FROM to send receipts.");
    return;
  }

  await sendEmail(order.customerEmail, `Receipt for ${order.code}`, renderReceiptHtml(order));

  const owner = clean(process.env.OWNER_NOTIFY_EMAIL);
  if (!owner) {
    console.log("Owner email skipped: set OWNER_NOTIFY_EMAIL to hear about paid orders.");
    return;
  }
  try {
    await sendEmail(owner, `New paid order ${order.code}`, renderOwnerNoticeHtml(order));
  } catch (error) {
    console.error("Owner email failed", error);
  }
}
