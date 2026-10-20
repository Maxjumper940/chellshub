import type { Metadata } from "next";
import { AdminPanel } from "@/components/AdminPanel";
import { OwnerNav } from "@/components/OwnerNav";
import { requireSection } from "@/lib/auth";
import { listProducts } from "@/lib/products";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your products",
};

export default async function AdminPage() {
  const access = await requireSection("products");
  const products = await listProducts();

  return (
    <main id="content" className="page">
      <div className="narrow">
        <p className="eyebrow">{access.kind === "owner" ? "Shop owner" : "Helper"}</p>
        <h1>Your products</h1>
        <p className="hint">Signed in as {access.email ?? access.username}</p>
        <OwnerNav current="products" sections={access.sections} showHelpers={access.kind === "owner"} />
        <p className="lede">
          Add a photo, a name, and a price in naira. It shows on the shop page as soon as you save.
        </p>
        <AdminPanel products={products} />
      </div>
    </main>
  );
}
