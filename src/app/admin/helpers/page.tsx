import type { Metadata } from "next";
import { HelpersPanel } from "@/components/HelpersPanel";
import { OwnerNav } from "@/components/OwnerNav";
import { requireOwner } from "@/lib/auth";
import { isAdminGoogleEmail } from "@/lib/google";
import { listHelpers } from "@/lib/helpers";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Helpers",
};

export default async function HelpersPage() {
  const access = await requireOwner();
  const helpers = await listHelpers();

  return (
    <main id="content" className="page">
      <div className="narrow">
        <p className="eyebrow">Shop owner</p>
        <h1>Helpers</h1>
        <p className="hint">Signed in as {access.email ?? access.username}</p>
        <OwnerNav current="helpers" sections={access.sections} showHelpers />
        <p className="lede">
          Add a person by their Gmail address and tick the sections they may open. They use the same Google button on
          the login page. Untick a section, pause them, or remove them, and it applies the next time they open a page.
        </p>
        <HelpersPanel
          helpers={helpers.map((helper) => ({
            ...helper,
            ownerAccount: isAdminGoogleEmail(helper.email),
          }))}
        />
      </div>
    </main>
  );
}
