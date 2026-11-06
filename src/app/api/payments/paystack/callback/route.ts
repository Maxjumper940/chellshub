import { NextResponse, type NextRequest } from "next/server";
import { isOrderCode } from "@/lib/orders";
import { siteOrigin } from "@/lib/payments/config";
import { verifyPaystackCharge } from "@/lib/payments/paystack";
import { settleVerifiedPayment } from "@/lib/payments/settle";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const origin = siteOrigin(request);
  const reference = request.nextUrl.searchParams.get("reference") || request.nextUrl.searchParams.get("trxref") || "";
  const back = new URL(isOrderCode(reference) ? `/order/${reference}` : "/cart", origin);

  const charge = reference ? await verifyPaystackCharge(reference) : null;
  if (!charge) {
    back.searchParams.set("payment", "unpaid");
    return NextResponse.redirect(back);
  }

  const settled = await settleVerifiedPayment(charge);
  const code = settled.ok ? settled.code : reference;
  if (!isOrderCode(code)) {
    back.pathname = "/cart";
    back.searchParams.set("payment", "unpaid");
    return NextResponse.redirect(back);
  }
  back.pathname = `/order/${code}`;
  back.searchParams.set("payment", settled.ok ? "paid" : "rejected");
  return NextResponse.redirect(back);
}
