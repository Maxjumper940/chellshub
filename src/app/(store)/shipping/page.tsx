import type { Metadata } from "next";
import { LegalDocument } from "@/components/LegalDocument";
import { DELIVERY_AREA_PLACEHOLDER, SHOP_CONTACT_EMAIL } from "@/lib/shop-info";

export const metadata: Metadata = {
  title: "Delivery",
  description: "How ChellsHub delivers orders in Nigeria.",
};

export default function ShippingPage() {
  return (
    <LegalDocument
      title="Delivery"
      lede="The shop delivers the order to the address you give. It confirms the area, the fee, and the timing with you before you pay."
    >
      <h2>Where the shop delivers</h2>
      <p>
        Delivery area: <strong>{DELIVERY_AREA_PLACEHOLDER}</strong>. Replace this with the real areas before the shop
        goes live. If the shop cannot deliver to your address, it will say so when it calls, before you pay.
      </p>

      <h2>Time and fees</h2>
      <p>
        A delivery time on a message or on this site is an estimate, not a guarantee, unless the shop states a
        particular time when it confirms the order. Any delivery fee is told to you before you pay. The order page on
        this site shows the item total from the shop prices. It does not add a hidden fee.
      </p>

      <h2>Address and handover</h2>
      <p>
        Give a house number, street, and area the rider can find, and a phone number that rings. The shop is
        responsible for the goods until they are handed to you, or to a person at that address who accepts them. If
        the address or phone number is wrong, the shop will try to reach you. A second attempt can cost an extra
        delivery fee, which the shop will tell you before charging it.
      </p>
      <p>
        Your order code page shows the progress only: received, confirmed, or delivered. It does not show your name,
        phone number, or address.
      </p>

      <h2>If it does not arrive</h2>
      <p>
        If the order does not arrive in the time the shop confirmed, contact{" "}
        <a href={`mailto:${SHOP_CONTACT_EMAIL}`}>{SHOP_CONTACT_EMAIL}</a> with the order code. The shop will trace it,
        send it again, or refund you under the refund policy. Your rights under the Federal Competition and Consumer
        Protection Act 2018 still apply.
      </p>
    </LegalDocument>
  );
}
