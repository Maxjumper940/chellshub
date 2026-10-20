import type { LucideIcon } from "lucide-react";

export function Glyph({ icon: Icon, size = 18 }: { icon: LucideIcon; size?: number }) {
  return <Icon aria-hidden="true" size={size} strokeWidth={2} />;
}
