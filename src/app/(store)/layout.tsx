import { CookieNotice } from "@/components/CookieNotice";
import { ScrollTop } from "@/components/ScrollTop";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getAccess } from "@/lib/auth";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const access = await getAccess();
  return (
    <div className="store">
      <SiteHeader access={access} />
      {children}
      <SiteFooter access={access} />
      <CookieNotice />
      <ScrollTop />
    </div>
  );
}
