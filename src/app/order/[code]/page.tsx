import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClearCart } from "@/components/ClearCart";
import { getOrderByCode, isOrderCode } from "@/lib/orders";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Order",
  robots: { index: false, follow: false },
};

export default async function OrderConfirmationPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ payment?: string }>;
}) {
  const { code } = await params;
  const query = await searchParams;
  if (!isOrderCode(code)) notFound();
  const order = await getOrderByCode(code);
  if (!order) notFound();

  const paid = order.paymentStatus === "paid";
  const rejected = !paid && query.payment === "rejected";

  return (
    <main id="content" className="page">
      <div className="narrow">
        <p className="eyebrow">ChellsHub</p>
        <h1>{paid ? "Thank you" : "Payment not finished"}</h1>
        {paid ? (
          <>
            <ClearCart />
            <p className="lede">Payment is in. The shop has your order. A receipt goes to your email when email is set up.</p>
          </>
        ) : (
          <p className="lede">
            {rejected
              ? "The payment was not accepted. The amount or the reference did not match this order."
              : "This order is still waiting for payment. If you closed the payment page, go back to the cart and try again."}
          </p>
        )}
        <p className="order-code">
          Order code <strong>{order.code}</strong>
        </p>
        <p className="hint">{paid ? "Paid" : "Awaiting payment"}</p>
        <a className="button" href={paid ? "/account/orders" : "/cart"}>
          {paid ? "My orders" : "Back to the cart"}
        </a>
      </div>
    </main>
  );
}
