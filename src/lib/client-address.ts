type HeaderSource = { get(name: string): string | null };

export function clientAddress(headerList: HeaderSource): string {
  const forwarded = headerList.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const real = headerList.get("x-real-ip")?.trim() ?? "";
  const raw = forwarded || real || "local";
  const cleaned = raw.replace(/[^a-zA-Z0-9:.]/g, "").slice(0, 64);
  return cleaned || "unknown";
}
