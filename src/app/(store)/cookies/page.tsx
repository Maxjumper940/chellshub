import type { Metadata } from "next";
import { LegalDocument } from "@/components/LegalDocument";

export const metadata: Metadata = {
  title: "Cookie notice",
  description: "The cookies and browser storage ChellsHub uses.",
};

export default function CookiesPage() {
  return (
    <LegalDocument
      title="Cookie notice"
      lede="ChellsHub does not use advertising or analytics cookies. It uses one sign-in cookie for the owner, and this browser’s own storage for your cart."
    >
      <h2>Cookies</h2>
      <ul>
        <li>
          <strong>chellshub_session</strong> — set when the owner or a helper signs in. It is httpOnly, so page scripts
          cannot read it, and it is marked Secure on the public HTTPS site. It lasts 7 days. Customers do not get this
          cookie.
        </li>
        <li>
          <strong>chellshub_oauth_state</strong> — a short-lived cookie used only while Google sign-in is in progress,
          so the site can check the reply came from the sign-in it started. It is httpOnly and expires within 10
          minutes.
        </li>
      </ul>

      <h2>Stored in this browser, not sent as a cookie</h2>
      <ul>
        <li>
          <strong>chellshub-cart</strong> — the items you added. It stays until you place the order or remove them.
          Another phone has its own cart.
        </li>
        <li>
          <strong>chellshub-details</strong> — your name, phone, and address, only if “Remember my details on this
          phone” is ticked. Delivery notes are not saved.
        </li>
        <li>
          <strong>chellshub-admin-theme</strong> — light or dark theme on the owner pages, on that browser.
        </li>
        <li>
          <strong>chellshub-cookie-notice</strong> — remembers that you closed the short notice at the bottom of the
          shop.
        </li>
      </ul>

      <h2>Your choice</h2>
      <p>
        The sign-in cookies are needed for the owner pages. The cart and remembered details are for you. Untick
        “Remember my details on this phone”, or clear this site’s data in your browser settings, to remove them. The
        shop has no advertising cookies to opt out of. The privacy policy explains the personal data in an order.
      </p>
    </LegalDocument>
  );
}