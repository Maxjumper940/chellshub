import type { Metadata } from "next";
import { LegalDocument } from "@/components/LegalDocument";
import { SHOP_CONTACT_EMAIL } from "@/lib/shop-info";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "How ChellsHub handles personal data under the Nigeria Data Protection Act 2023.",
};

export default function PrivacyPage() {
  return (
    <LegalDocument
      title="Privacy policy"
      lede="This policy explains what ChellsHub collects when you shop, why, and the choices you have under the Nigeria Data Protection Act 2023 (NDPA)."
    >
      <h2>Who is responsible</h2>
      <p>
        ChellsHub is the data controller for customer orders. Questions and requests go to{" "}
        <a href={`mailto:${SHOP_CONTACT_EMAIL}`}>{SHOP_CONTACT_EMAIL}</a>.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>Your name, phone number, delivery address, area or city, and any delivery note you type at checkout.</li>
        <li>The items in the order, the prices in the shop at that moment, the order code, and the order status.</li>
        <li>A review, if you write one: the name you type, a star rating, and the words you send. It is not shown until the shop approves it.</li>
        <li>Your cart, and the delivery details you ask this phone to remember. Those stay in this browser, not in a customer account. Customers do not need an account.</li>
        <li>For the owner and any helper: the Google email used to sign in, and a sign-in cookie. The owner password is stored only as a bcrypt hash. The shop never keeps the password itself.</li>
        <li>The internet address of a connection, for a short time, so the site can slow down repeated sign-in, checkout, and order-lookup attempts.</li>
      </ul>
      <p>This website does not take card payments. Do not send a card number, bank PIN, or one-time password to the shop by chat or email.</p>

      <h2>Why we use it</h2>
      <ul>
        <li>To take your order, call you, and deliver it. That is a contract, or steps you asked for before the shop confirms the contract.</li>
        <li>To show product reviews after the shop has read them, and to run the private owner pages.</li>
        <li>To keep the site safe: limiting repeated attempts, and signing the owner in. That is a legitimate interest in protecting the shop and its customers.</li>
        <li>Remembering your delivery details is optional. Untick “Remember my details on this phone” and the site will not store them for next time.</li>
      </ul>

      <h2>Who else sees it</h2>
      <p>The shop does not sell personal data. These providers process it only so the shop can run:</p>
      <ul>
        <li>The company that hosts the website (Vercel), which may keep connection logs.</li>
        <li>The company that stores products, orders, and photos when the shop is online (Supabase).</li>
        <li>Google, only when an owner or helper chooses “Continue with Google”.</li>
        <li>WhatsApp, only if you tap a button that opens a chat with the shop. That message is then handled by WhatsApp.</li>
      </ul>
      <p>
        Some of these providers store data outside Nigeria. Where the NDPA requires it, the shop relies on a contract or
        another safeguard with the provider, and only shares what the order or the sign-in needs.
      </p>

      <h2>How long we keep it</h2>
      <p>
        Orders are kept so the shop can deliver, deal with a complaint, and meet record-keeping duties under Nigerian
        law. Ask us to delete details we are not required to keep. Reviews stay until the shop deletes them or the
        product is removed. Sign-in attempt counters expire after about 15 minutes. The owner sign-in cookie lasts 7
        days unless you sign out.
      </p>

      <h2>Your rights</h2>
      <p>Under the NDPA you can ask the shop to:</p>
      <ul>
        <li>tell you what it holds about you, and give you a copy;</li>
        <li>correct something that is wrong;</li>
        <li>delete data it is not required to keep;</li>
        <li>limit or stop a use that is based on legitimate interest;</li>
        <li>send you data you provided, where the law says it must be portable.</li>
      </ul>
      <p>
        Email <a href={`mailto:${SHOP_CONTACT_EMAIL}`}>{SHOP_CONTACT_EMAIL}</a> with the order code if you have one.
        You can also complain to the Nigeria Data Protection Commission (NDPC). Nothing in this policy takes away that
        right.
      </p>

      <h2>Deleting your data</h2>
      <p>
        Customers do not have accounts on ChellsHub, so there is no account to delete. Your cart and any delivery
        details you chose to remember are stored only in your own browser, and you can remove them by clearing this
        site&rsquo;s data in your browser settings.
      </p>
      <p>
        To have an order or a review deleted, email{" "}
        <a href={`mailto:${SHOP_CONTACT_EMAIL}`}>{SHOP_CONTACT_EMAIL}</a> with the order code or the name on the
        review. The shop will delete what it is not required by law to keep, and will reply within 30 days. Order
        records the shop must keep for tax or accounting can be kept until that duty ends, and are then deleted.
      </p>

      <h2>Children</h2>
      <p>
        The shop is not aimed at children. Do not place an order in a child’s name. If you believe we have collected a
        child’s data, email us and we will delete it unless the law requires us to keep it.
      </p>
    </LegalDocument>
  );
}
