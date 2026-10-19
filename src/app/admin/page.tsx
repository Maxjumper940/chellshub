import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminPanel } from "@/components/AdminPanel";
import { OwnerNav } from "@/components/OwnerNav";
import { getSession } from "@/lib/auth";
import { listProducts } from "@/lib/products";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your products",
};

export default async function AdminPage() {
  const session = await getSession();
  if (!session) redirect("/admin/login");
  const products = await listProducts();

  return (
    <main id="content" className="page">
      <div className="narrow">
        <p className="eyebrow">Shop owner</p>
        <h1>Your products</h1>
        {session.email ? <p className="hint">Signed in as {session.email}</p> : null}
        <OwnerNav current="products" />
        <p className="lede">
          Add a photo, a name, and a price in naira. It shows on the shop page as soon as you save.
        </p>
        <AdminPanel products={products} />
      </div>
    </main>
  );
}
