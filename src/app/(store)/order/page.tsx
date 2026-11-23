import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Search } from "lucide-react";
import { Glyph } from "@/components/Glyph";
import { isOrderCode, orderCodeExists } from "@/lib/orders";
import { addressKeys, LOOKUP_LIMIT_MESSAGE, hit, overLimit } from "@/lib/throttle";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Track your order",
  robots: { index: false, follow: false },
};

function normalizeCode(raw: string): string {
  const compact = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const body = compact.startsWith("CH") ? compact.slice(2) : compact;
  return `CH-${body}`;
}

export default async function TrackOrderPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code: raw } = await searchParams;
  let notFoundMessage = false;
  let limitedMessage = false;
  if (raw) {
    const keys = addressKeys(await headers(), "order");
    if (await overLimit([keys.ipKey], 60, keys.globalKey, 400)) {
      limitedMessage = true;
    } else {
      await hit([keys.ipKey, keys.globalKey]);
      const code = normalizeCode(raw);
      if (isOrderCode(code) && (await orderCodeExists(code))) redirect(`/order/${code}`);
      notFoundMessage = true;
    }
  }

  return (
    <main id="content" className="page">
      <div className="narrow">
        <p className="eyebrow">ChellsHub</p>
        <h1>Track your order</h1>
        <p className="lede">Type the order code you got after checkout. It looks like CH-K4M9QX.</p>
        {limitedMessage ? (
          <p className="alert" role="alert">
            {LOOKUP_LIMIT_MESSAGE}
          </p>
        ) : null}
        {notFoundMessage ? (
          <p className="alert" role="alert">
            We could not find that order code. Check the letters and try again.
          </p>
        ) : null}
        <form className="form-card track-form" method="get" action="/order">
          <label className="field">
            Order code
            <input
              name="code"
              type="text"
              autoComplete="off"
              autoCapitalize="characters"
              placeholder="CH-K4M9QX"
              defaultValue={raw ?? ""}
              required
              maxLength={12}
            />
          </label>
          <button className="button" type="submit">
            <Glyph icon={Search} />
            Find order
          </button>
        </form>
      </div>
    </main>
  );
}
