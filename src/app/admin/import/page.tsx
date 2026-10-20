import type { Metadata } from "next";
import { ImportPanel } from "@/components/ImportPanel";
import { requireOwner } from "@/lib/auth";
import { listProducts } from "@/lib/products";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Import products",
};

export default async function ImportPage() {
  const access = await requireOwner();
  const products = await listProducts();

  return (
    <div className="console-page">
      <h1>Import products</h1>
      <p className="console-sub">
        Signed in as {access.email ?? access.username}. Choose one CSV and the photos it names. Photos upload one at a
        time, then the products are saved in small groups. Running the same file again skips products that are already
        there. Turn on Update existing products to replace a photo when the name matches.
      </p>
      <ImportPanel catalog={products.map((product) => ({ name: product.name, imageFile: product.imageFile }))} />
    </div>
  );
}
