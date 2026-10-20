import { NextResponse, type NextRequest } from "next/server";
import { flutterwaveWebhookHash } from "@/lib/payments/config";
import { verifyFlutterwaveCharge } from "@/lib/payments/flutterwave";
import { settleVerifiedPayment } from "@/lib/payments/settle";
import { flutterwaveHashMatches } from "@/lib/payments/signature";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function referenceFrom(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const data = (payload as { data?: { status?: unknown; tx_ref?: unknown } }).data;
  if (!data || data.status !== "successful") return null;
  return typeof data.tx_ref === "string" ? data.tx_ref : null;
}

export async function POST(request: NextRequest) {
  const raw = await request.text();
  if (!flutterwaveHashMatches(request.headers.get("verif-hash"), flutterwaveWebhookHash())) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const reference = referenceFrom(payload);
  if (!reference) return NextResponse.json({ ok: true });

  const charge = await verifyFlutterwaveCharge(reference);
  if (!charge) return NextResponse.json({ ok: true });
  await settleVerifiedPayment(charge);
  return NextResponse.json({ ok: true });
}
