import type { Metadata, Viewport } from "next";
import "@fontsource/outfit/latin-400.css";
import "@fontsource/outfit/latin-500.css";
import "@fontsource/outfit/latin-600.css";
import "@fontsource-variable/fraunces/wght.css";
import { CartProvider } from "@/components/CartProvider";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getSession } from "@/lib/auth";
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
  const session = await getSession();
  const owner = Boolean(session);

  return (
    <html lang="en">
      <body>
        <CartProvider>
          <SiteHeader owner={owner} />
          {children}
          <SiteFooter owner={owner} />
        </CartProvider>
      </body>
    </html>
  );
}
