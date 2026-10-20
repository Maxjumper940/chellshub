"use client";

import { useEffect } from "react";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("Page failed to load");
  }, []);

  return (
    <main id="content" className="page">
      <div className="narrow">
        <h1>Something went wrong</h1>
        <p className="lede">
          The page could not finish loading. Check your connection, then try again. If this keeps happening, refresh
          the page.
        </p>
        <button className="button" type="button" onClick={() => reset()}>
          Try again
        </button>
      </div>
    </main>
  );
}
