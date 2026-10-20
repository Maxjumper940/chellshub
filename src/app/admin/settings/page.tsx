import type { Metadata } from "next";
import { SettingsForm } from "@/components/SettingsForm";
import { requireOwner } from "@/lib/auth";
import { getWhatsAppNumber } from "@/lib/settings";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Settings",
};

export default async function SettingsPage() {
  const access = await requireOwner();
  const number = await getWhatsAppNumber();

  return (
    <div className="console-page console-narrow">
      <h1>Settings</h1>
      <p className="console-sub">Signed in as {access.email ?? access.username}. This number is used by Ask for price.</p>
      <SettingsForm number={number} />
    </div>
  );
}
