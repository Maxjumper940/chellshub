import { AdminConsole, type ConsoleLink } from "@/components/AdminConsole";
import { getAccess } from "@/lib/auth";
import { consoleItems } from "@/lib/dashboard";
import { listOrders } from "@/lib/orders";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const access = await getAccess();
  if (!access) return children;

  const pending = access.sections.includes("orders")
    ? (await listOrders()).filter((order) => order.status === "pending").length
    : 0;
  const links: ConsoleLink[] = consoleItems(access).map((item) =>
    item.id === "orders" && pending > 0 ? { ...item, badge: pending } : item,
  );

  return (
    <>
      <script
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
