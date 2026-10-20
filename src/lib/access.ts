import type { Helper } from "@/lib/helpers";
import { isAdminGoogleEmail } from "@/lib/google";
import { SECTION_IDS, normalizeSections, sectionHome, type SectionId } from "@/lib/sections";
import type { SessionUser } from "@/lib/session-token";

export type ShopAccess = {
  kind: "owner" | "helper";
  username: string;
  email?: string;
  name: string;
  sections: SectionId[];
};

export function sectionAllowed(access: ShopAccess | null, section: SectionId): boolean {
  return Boolean(access?.sections.includes(section));
}

export function accessFromIdentity(
  session: SessionUser | null,
  google: { username: string; email: string } | null,
  helper: Helper | null,
): ShopAccess | null {
  if (session) {
    return {
      kind: "owner",
      username: session.username,
      email: session.email,
      name: "",
      sections: [...SECTION_IDS],
    };
  }

  if (!google || !helper || helper.email !== google.email || helper.paused) return null;
  const sections = normalizeSections(helper.sections);
  if (sections.length === 0) return null;
  return {
    kind: "helper",
    username: google.username,
    email: google.email,
    name: helper.name,
    sections,
  };
}

export function decideGoogleLogin(
  email: string,
  helper: Helper | null,
): { ok: true; redirectTo: string } | { ok: false; error: "google_denied" | "google_paused" } {
  const normalized = email.trim().toLowerCase();
  if (isAdminGoogleEmail(normalized)) return { ok: true, redirectTo: "/admin" };
  if (helper && helper.email === normalized && helper.paused) return { ok: false, error: "google_paused" };
  const sections = helper && helper.email === normalized ? normalizeSections(helper.sections) : [];
  if (sections.length === 0) return { ok: false, error: "google_denied" };
  return { ok: true, redirectTo: sectionHome(sections) };
}
