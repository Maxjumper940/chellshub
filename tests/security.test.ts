import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { clientAddress } from "../src/lib/client-address.ts";
import { contentSecurityPolicy, SECURITY_HEADERS, SVG_MEDIA_CSP } from "../src/lib/security-headers.ts";
import { SHOP_CONTACT_EMAIL } from "../src/lib/shop-info.ts";

describe("security headers", () => {
  test("blocks framing, plugins, and a foreign form target", () => {
    const policy = contentSecurityPolicy("abc123", false, true);
    assert.match(policy, /default-src 'self'/);
    assert.match(policy, /object-src 'none'/);
    assert.match(policy, /frame-ancestors 'none'/);
    assert.match(policy, /base-uri 'self'/);
    assert.match(policy, /form-action 'self'/);
    assert.match(policy, /nonce-abc123/);
    assert.match(policy, /upgrade-insecure-requests/);
    assert.equal(policy.includes("upgrade-insecure-requests") && contentSecurityPolicy("abc", false, false).includes("upgrade-insecure-requests"), false);
    assert.ok(SECURITY_HEADERS.some((header) => header.key === "X-Content-Type-Options" && header.value === "nosniff"));
    assert.match(SVG_MEDIA_CSP, /sandbox/);
    assert.match(SVG_MEDIA_CSP, /script-src 'none'|default-src 'none'/);
  });
});

describe("client address", () => {
  test("uses the first forwarded address and drops junk", () => {
    const headers = new Headers({ "x-forwarded-for": "203.0.113.8, 10.0.0.1" });
    assert.equal(clientAddress(headers), "203.0.113.8");
    assert.equal(clientAddress(new Headers({ "x-forwarded-for": "not an address" })), "notanaddress");
    assert.equal(clientAddress(new Headers()), "local");
  });
});

describe("legal pages", () => {
  test("name the contact email and the Nigerian statutes", () => {
    const info = fs.readFileSync(path.join(process.cwd(), "src/lib/shop-info.ts"), "utf8");
    const layout = fs.readFileSync(path.join(process.cwd(), "src/components/LegalDocument.tsx"), "utf8");
    const privacy = fs.readFileSync(path.join(process.cwd(), "src/app/(store)/privacy/page.tsx"), "utf8");
    const terms = fs.readFileSync(path.join(process.cwd(), "src/app/(store)/terms/page.tsx"), "utf8");
    const refunds = fs.readFileSync(path.join(process.cwd(), "src/app/(store)/refunds/page.tsx"), "utf8");
    const shipping = fs.readFileSync(path.join(process.cwd(), "src/app/(store)/shipping/page.tsx"), "utf8");
    const cookies = fs.readFileSync(path.join(process.cwd(), "src/app/(store)/cookies/page.tsx"), "utf8");
    const email = new RegExp(SHOP_CONTACT_EMAIL.replace(".", "\\."));
    assert.match(info, email);
    assert.match(layout, /SHOP_CONTACT_EMAIL/);
    for (const source of [privacy, terms, refunds, shipping, cookies]) {
      assert.match(source, /LegalDocument/);
    }
    assert.match(privacy, /Nigeria Data Protection Act 2023/);
    assert.match(terms, /Federal Competition and Consumer Protection Act 2018/);
    assert.match(refunds, /FCCPA/);
    assert.match(shipping, /Delivery area/);
    assert.match(cookies, /chellshub_session/);
  });
});
