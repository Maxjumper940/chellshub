import { NextResponse, type NextRequest } from "next/server";
import { paystackSecret } from "@/lib/payments/config";
import { verifyPaystackCharge } from "@/lib/payments/paystack";
import { settleVerifiedPayment } from "@/lib/payments/settle";
import { paystackSignatureMatches } from "@/lib/payments/signature";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function referenceFrom(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const body = payload as { event?: unknown; data?: { reference?: unknown } };
  if (body.event !== "charge.success") return null;
  return typeof body.data?.reference === "string" ? body.data.reference : null;
}

export async function POST(request: NextRequest) {
  const raw = await request.text();
  const secret = paystackSecret();
  if (!paystackSignatureMatches(raw, request.headers.get("x-paystack-signature"), secret)) {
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

  const charge = await verifyPaystackCharge(reference);
  if (!charge) return NextResponse.json({ ok: true });
  await settleVerifiedPayment(charge);
  return NextResponse.json({ ok: true });
}
