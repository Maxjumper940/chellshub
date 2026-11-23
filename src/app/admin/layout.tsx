import { headers } from "next/headers";
import { AdminConsole, type ConsoleLink } from "@/components/AdminConsole";
import { getAccess } from "@/lib/auth";
import { consoleItems } from "@/lib/dashboard";
import { listOrders } from "@/lib/orders";
import { countPendingReviews } from "@/lib/reviews";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const access = await getAccess();
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  if (!access) return children;

  const pending = access.sections.includes("orders")
    ? (await listOrders()).filter((order) => order.status === "pending").length
    : 0;
  const waitingReviews = access.sections.includes("products") ? await countPendingReviews().catch(() => 0) : 0;
  const badges: Partial<Record<ConsoleLink["id"], number>> = { orders: pending, reviews: waitingReviews };
  const links: ConsoleLink[] = consoleItems(access).map((item) => {
    const badge = badges[item.id] ?? 0;
    return badge > 0 ? { ...item, badge } : item;
  });

  return (
    <>
      <script
        nonce={nonce}
        dangerouslySetInnerHTML={{
          __html:
            "try{if(localStorage.getItem('chellshub-admin-theme')==='dark')document.documentElement.dataset.adminTheme='dark';}catch(e){}",
        }}
      />
      <AdminConsole email={access.email ?? access.username} role={access.kind === "owner" ? "Owner" : "Helper"} links={links}>
        {children}
      </AdminConsole>
    </>
  );
}
