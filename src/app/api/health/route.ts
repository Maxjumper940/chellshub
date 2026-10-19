import { listProducts } from "@/lib/products";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET() {
  try {
    listProducts();
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 500 });
  }
}
