import { formatLagosTime } from "@/lib/orders-format";
import { paymentProviderLabel } from "@/lib/payments/config";
import type { ShopOrder } from "@/lib/orders";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function shell(title: string, body: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:24px 12px;background:#f6f1e7;color:#241c16;font-family:Georgia,serif;">
  <div style="max-width:480px;margin:0 auto;background:#fffaf3;border:1px solid #e6dccb;border-radius:20px;padding:24px;">
    <p style="margin:0 0 8px;letter-spacing:0.08em;text-transform:uppercase;font-family:Arial,sans-serif;font-size:12px;">ChellsHub</p>
    <h1 style="margin:0 0 12px;font-size:32px;">${escapeHtml(title)}</h1>
    ${body}
  </div>
</body>
</html>`;
}

function itemRows(order: ShopOrder): string {
  return order.items
    .map(
      (item) => `<tr>
        <td style="padding:8px 0;border-top:1px solid #eadfce;">${item.quantity} × ${escapeHtml(item.name)}</td>
        <td style="padding:8px 0;border-top:1px solid #eadfce;text-align:right;">${escapeHtml(item.unitPriceLabel)} · ${escapeHtml(item.lineLabel)}</td>
      </tr>`,
    )
    .join("");
}

export function renderReceiptHtml(order: ShopOrder): string {
  const when = order.paidAt ? formatLagosTime(order.paidAt) : order.whenLabel;
  const where = [order.address, order.city].filter(Boolean).join(", ");
  const body = `
    <p style="font-family:Arial,sans-serif;">Payment received for your ChellsHub order.</p>
    <p style="font-size:28px;margin:12px 0;">Order code <strong>${escapeHtml(order.code)}</strong></p>
    <table style="width:100%;border-collapse:collapse;font-family:Arial,sans-serif;font-size:15px;">${itemRows(order)}</table>
    <p style="font-size:22px;">Total <strong>${escapeHtml(order.totalLabel)}</strong></p>
    <p style="font-family:Arial,sans-serif;">Paid with ${escapeHtml(paymentProviderLabel(order.paymentProvider))}<br />Reference ${escapeHtml(order.paymentReference || order.code)}<br />${escapeHtml(when)}</p>
    ${where ? `<p style="font-family:Arial,sans-serif;">Deliver to ${escapeHtml(where)}</p>` : ""}
    <p style="font-family:Arial,sans-serif;">ChellsHub</p>`;
  return shell(`Receipt ${order.code}`, body);
}

export function renderOwnerNoticeHtml(order: ShopOrder): string {
  const notes = order.notes ? `<p style="font-family:Arial,sans-serif;">Notes: ${escapeHtml(order.notes)}</p>` : "";
  const where = [order.address, order.city].filter(Boolean).join(", ");
  const body = `
    <p style="font-family:Arial,sans-serif;">A customer paid for a new order.</p>
    <p style="font-size:28px;margin:12px 0;">Order code <strong>${escapeHtml(order.code)}</strong></p>
    <p style="font-family:Arial,sans-serif;">${escapeHtml(order.customerName)}<br />${escapeHtml(order.phone)}<br />${escapeHtml(order.customerEmail)}${where ? `<br />${escapeHtml(where)}` : ""}</p>
    ${notes}
    <table style="width:100%;border-collapse:collapse;font-family:Arial,sans-serif;font-size:15px;">${itemRows(order)}</table>
    <p style="font-size:22px;">Total <strong>${escapeHtml(order.totalLabel)}</strong></p>
    <p style="font-family:Arial,sans-serif;">${escapeHtml(paymentProviderLabel(order.paymentProvider))} · ${escapeHtml(order.paymentReference || order.code)}<br />${escapeHtml(order.whenLabel)}</p>`;
  return shell(`New paid order ${order.code}`, body);
}
