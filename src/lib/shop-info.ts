export const SHOP_CONTACT_EMAIL = "munachimsoogun@gmail.com";
// Set these to the registered business name and address once the owner confirms them.
// While they are null, the legal pages show the shop name "ChellsHub" and leave the address out.
export const BUSINESS_NAME_PLACEHOLDER: string | null = null;
export const BUSINESS_ADDRESS_PLACEHOLDER: string | null = null;
export const DELIVERY_AREA_PLACEHOLDER = "[Delivery areas — for example, Lagos]";

export const LEGAL_LINKS = [
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/refunds", label: "Refunds" },
  { href: "/shipping", label: "Delivery" },
  { href: "/cookies", label: "Cookies" },
] as const;
