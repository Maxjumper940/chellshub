import type { Metadata } from "next";
import { LegalDocument } from "@/components/LegalDocument";
import { SHOP_CONTACT_EMAIL } from "@/lib/shop-info";

export const metadata: Metadata = {
  title: "Terms of sale",
  description: "Terms for browsing and buying from ChellsHub under Nigerian consumer law.",
};

export default function TermsPage() {
  return (
    <LegalDocument
      title="Terms of sale"
      lede="These terms cover use of the ChellsHub website and orders you place through it. They sit alongside the Federal Competition and Consumer Protection Act 2018 (FCCPA). They do not remove rights that Act gives you."
    >
      <h2>The shop</h2>
      <p>
        The seller is the business named at the top of this page. Fill in the legal name and address before taking
        orders from the public. Contact: <a href={`mailto:${SHOP_CONTACT_EMAIL}`}>{SHOP_CONTACT_EMAIL}</a>.
      </p>

      <h2>Using the site</h2>
      <p>
        You can browse and order without an account. Prices are in Nigerian naira (₦) and are the prices stored in the
        shop when you place the order. A product marked “Ask for price” cannot be checked out until the shop sets a
        price. The owner pages are private. Do not try to sign in, probe, or disrupt them if you are not the owner or
        a helper the owner has added.
      </p>
      <p>Do not place an order you do not mean to complete, and do not send someone else’s phone number or address.</p>

      <h2>When a sale is made</h2>
      <p>
        Sending an order is a request. The shop confirms it by phone or message. The contract starts when the shop
        confirms, not when the order code appears. Until then, the shop may decline an order, for example if an item
        has sold out or it cannot deliver to the address.
      </p>
      <p>
        This website does not take payment. The shop tells you the item total and any delivery fee, and agrees how you
        will pay, before you pay. You do not pay a fee that was not stated.
      </p>

      <h2>Goods</h2>
      <p>
        The shop will describe goods honestly. Photos and descriptions are there to help you choose. If something is
        not as described, see the refund policy. Title in the goods passes to you when you have paid and the shop has
        handed them over at the address you gave.
      </p>

      <h2>Liability</h2>
      <p>
        The shop is responsible for providing the goods you ordered with reasonable care. Nothing here limits liability
        for death or personal injury caused by negligence, for fraud, or for any right the FCCPA or another Nigerian
        law does not allow a shop to limit. The shop is not responsible for loss caused by a wrong phone number or
        address that you provided.
      </p>

      <h2>Law</h2>
      <p>
        Nigerian law applies. If a sentence in these terms is unfair under the FCCPA, that sentence is not applied, and
        the rest of the terms stay in place. You can complain to the shop first, and you may also contact the Federal
        Competition and Consumer Protection Commission (FCCPC).
      </p>
    </LegalDocument>
  );
}
