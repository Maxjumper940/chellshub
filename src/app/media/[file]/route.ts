import fs from "node:fs";
import { contentTypeFor, svgIsUnsafe } from "@/lib/images";
import { SVG_MEDIA_CSP } from "@/lib/security-headers";
import { storageMode } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ file: string }> }) {
  try {
    if (storageMode() !== "sqlite") return new Response("Not found", { status: 404 });
  } catch {
    return new Response("Not found", { status: 404 });
  }

  const { file } = await context.params;
  const { imagePath } = await import("@/lib/sqlite/files");
  const full = imagePath(file);
  const type = contentTypeFor(file);
  if (!full || !type || !fs.existsSync(full)) {
    return new Response("Not found", { status: 404 });
  }

  const body = fs.readFileSync(full);
  if (type === "image/svg+xml" && svgIsUnsafe(body.toString("utf8"))) {
    return new Response("Not found", { status: 404 });
  }
  const headers: Record<string, string> = {
    "Content-Type": type,
    "Content-Length": String(body.length),
    "Cache-Control": "public, max-age=86400",
    "X-Content-Type-Options": "nosniff",
  };
  if (type === "image/svg+xml") {
    headers["Content-Security-Policy"] = SVG_MEDIA_CSP;
  }
  return new Response(body, { headers });
}
