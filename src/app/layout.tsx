import type { Metadata, Viewport } from "next";
import "@fontsource/outfit/latin-400.css";
import "@fontsource/outfit/latin-500.css";
import "@fontsource/outfit/latin-600.css";
import "@fontsource-variable/fraunces/wght.css";
import { CartProvider } from "@/components/CartProvider";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getAccess } from "@/lib/auth";
import { getCustomer } from "@/lib/customer-auth";
import "./globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: "ChellsHub",
    template: "%s · ChellsHub",
  },
  description: "ChellsHub is a small shop. Browse what is for sale, with prices in Nigerian naira.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f6f1e7",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [access, customer] = await Promise.all([getAccess(), getCustomer()]);

  return (
    <html lang="en">
      <body>
        <CartProvider>
          <SiteHeader access={access} customerEmail={customer?.email ?? null} />
          {children}
          <SiteFooter access={access} />
        </CartProvider>
      </body>
    </html>
  );
}
