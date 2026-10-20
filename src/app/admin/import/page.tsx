import type { Metadata } from "next";
import { ImportPanel } from "@/components/ImportPanel";
import { requireOwner } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Import products",
};

export default async function ImportPage() {
  const access = await requireOwner();

  return (
    <div className="console-page">
      <h1>Import products</h1>
      <p className="console-sub">
        Signed in as {access.email ?? access.username}. Choose one CSV and the photos it names. Photos upload one at a
        time, then the products are saved in small groups. Running the same file again skips products that are already
        there.
      </p>
      <ImportPanel />
    </div>
  );
}
