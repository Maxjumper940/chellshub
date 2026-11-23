import type { Metadata } from "next";
import { LegalDocument } from "@/components/LegalDocument";
import { SHOP_CONTACT_EMAIL } from "@/lib/shop-info";

export const metadata: Metadata = {
  title: "Refunds and returns",
  description: "How refunds and returns work for ChellsHub orders under the FCCPA.",
};

export default function RefundsPage() {
  return (
    <LegalDocument
      title="Refunds and returns"
      lede="You can ask for a refund when goods are faulty, not as described, or not delivered. A change-of-mind return is separate, and it never cancels the rights you have under the Federal Competition and Consumer Protection Act 2018 (FCCPA)."
    >
      <h2>If something is wrong</h2>
      <p>
        Contact <a href={`mailto:${SHOP_CONTACT_EMAIL}`}>{SHOP_CONTACT_EMAIL}</a> or the shop’s WhatsApp, with your
        order code. Tell the shop within 48 hours of delivery if you can see the damage or the mistake when the goods
        arrive, and as soon as you notice a problem that shows up later.
      </p>
      <p>Where the FCCPA gives you a remedy, the shop will repair, replace, or refund the item. You choose among the remedies the law makes available for that fault. The shop pays the reasonable cost of returning faulty goods.</p>

      <h2>If you change your mind</h2>
      <p>
        Before the shop dispatches the order, contact it and ask to cancel. After delivery, the shop accepts a
        change-of-mind return within 7 days if the item is unused, in its original condition, and safe to sell again.
        You pay the delivery cost of sending it back.
      </p>
      <p>
        The shop may refuse a change-of-mind return for perishable goods, goods made or personalised for you, or goods
        that cannot be resold for hygiene reasons. It will say so before you pay. A refusal on those grounds does not
        apply when the goods are faulty or not as described.
      </p>

      <h2>How a refund is paid</h2>
      <p>
        This website does not charge your card. The shop refunds you by the same method you used to pay it, unless you
        agree on another method. A confirmed refund is sent within 14 days of the shop agreeing it, or of receiving the
        returned goods, whichever is later.
      </p>

      <h2>If you are not satisfied</h2>
      <p>
        Email the shop first so it can put it right. If it does not, you can contact the Federal Competition and
        Consumer Protection Commission (FCCPC). These steps do not stop you from using any other right Nigerian law
        gives you.
      </p>
    </LegalDocument>
  );
}
