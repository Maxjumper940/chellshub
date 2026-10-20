import type { Metadata } from "next";
import { HelpersPanel } from "@/components/HelpersPanel";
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
    <div className="console-page console-narrow">
      <h1>Helpers</h1>
      <p className="console-sub">
        Signed in as {access.email ?? access.username}. Add a person by their Gmail address and tick the sections they
        may open. They use the Google button on the login page. A pause, a removal, or an unticked section applies the
        next time they open a page.
      </p>
        <HelpersPanel
          helpers={helpers.map((helper) => ({
            ...helper,
            ownerAccount: isAdminGoogleEmail(helper.email),
          }))}
        />
    </div>
  );
}
