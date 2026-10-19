import fs from "node:fs";
import { contentTypeFor, imagePath } from "@/lib/images";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ file: string }> }) {
  const { file } = await context.params;
  const full = imagePath(file);
  const type = contentTypeFor(file);
  if (!full || !type || !fs.existsSync(full)) {
    return new Response("Not found", { status: 404 });
  }

  const body = fs.readFileSync(full);
  const headers: Record<string, string> = {
    "Content-Type": type,
    "Content-Length": String(body.length),
    "Cache-Control": "public, max-age=86400",
    "X-Content-Type-Options": "nosniff",
  };
  if (type === "image/svg+xml") {
    headers["Content-Security-Policy"] = "default-src 'none'; style-src 'unsafe-inline'; sandbox";
  }
  return new Response(body, { headers });
}
