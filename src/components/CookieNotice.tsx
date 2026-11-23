"use client";

import { useEffect, useState } from "react";

const NOTICE_KEY = "chellshub-cookie-notice";

export function CookieNotice() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      setOpen(window.localStorage.getItem(NOTICE_KEY) !== "1");
    } catch {
      setOpen(true);
    }
  }, []);

  if (!open) return null;

  function dismiss() {
    try {
      window.localStorage.setItem(NOTICE_KEY, "1");
    } catch {
      // The notice can be closed for this visit even if storage is blocked.
    }
    setOpen(false);
  }

  return (
    <div className="cookie-notice" role="dialog" aria-label="Cookie notice">
      <p>
        This shop stores your cart in this browser. A sign-in cookie is used only for the shop owner.{" "}
        <a href="/cookies">Cookie notice</a>
      </p>
      <button className="button button-secondary" type="button" onClick={dismiss}>
        OK
      </button>
    </div>
  );
}
