import { LegalLinks } from "@/components/LegalLinks";
import {
  BUSINESS_ADDRESS_PLACEHOLDER,
  BUSINESS_NAME_PLACEHOLDER,
  SHOP_CONTACT_EMAIL,
} from "@/lib/shop-info";

export function LegalDocument({
  title,
  lede,
  children,
}: {
  title: string;
  lede: string;
  children: React.ReactNode;
}) {
  return (
    <main id="content" className="page">
      <article className="narrow legal">
        <p className="eyebrow">ChellsHub</p>
        <h1>{title}</h1>
        <p className="lede">{lede}</p>
        <p className="legal-identity">
          Shop: <strong>{BUSINESS_NAME_PLACEHOLDER ?? "ChellsHub"}</strong>
          {BUSINESS_ADDRESS_PLACEHOLDER ? (
            <>
              <br />
              Address: <strong>{BUSINESS_ADDRESS_PLACEHOLDER}</strong>
            </>
          ) : null}
          <br />
          Email: <a href={`mailto:${SHOP_CONTACT_EMAIL}`}>{SHOP_CONTACT_EMAIL}</a>
        </p>
        {children}
        <p className="hint">These pages were last updated on 31 December 2026. They are written for customers in Nigeria.</p>
        <LegalLinks label="More policies" />
      </article>
    </main>
  );
}
