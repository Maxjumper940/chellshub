import assert from "node:assert/strict";
import { afterEach, describe, test } from "node:test";
import {
  adminGoogleEmails,
  googleErrorMessage,
  googleRedirectUri,
  googleSetup,
  isAdminGoogleEmail,
  publicOrigin,
} from "../src/lib/google.ts";

const previous = {
  id: process.env.GOOGLE_CLIENT_ID,
  secret: process.env.GOOGLE_CLIENT_SECRET,
  emails: process.env.ADMIN_GOOGLE_EMAILS,
  redirect: process.env.GOOGLE_REDIRECT_URI,
  origin: process.env.CANONICAL_ORIGIN,
};

function restore(
  name: "GOOGLE_CLIENT_ID" | "GOOGLE_CLIENT_SECRET" | "ADMIN_GOOGLE_EMAILS" | "GOOGLE_REDIRECT_URI" | "CANONICAL_ORIGIN",
  value: string | undefined,
) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

afterEach(() => {
  restore("GOOGLE_CLIENT_ID", previous.id);
  restore("GOOGLE_CLIENT_SECRET", previous.secret);
  restore("ADMIN_GOOGLE_EMAILS", previous.emails);
  restore("GOOGLE_REDIRECT_URI", previous.redirect);
  restore("CANONICAL_ORIGIN", previous.origin);
});

describe("Google owner login", { concurrency: 1 }, () => {
  test("allowlists owner emails without caring about case or spacing", () => {
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    delete process.env.GOOGLE_REDIRECT_URI;
    process.env.ADMIN_GOOGLE_EMAILS = " Owner@Gmail.com, shop@chells.test ";
    assert.deepEqual(adminGoogleEmails(), ["owner@gmail.com", "shop@chells.test"]);
    assert.equal(isAdminGoogleEmail("OWNER@gmail.com"), true);
    assert.equal(isAdminGoogleEmail("stranger@gmail.com"), false);
    assert.equal(googleSetup(), "partial");
  });

  test("is ready only when the client, secret, and at least one email are set", () => {
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    delete process.env.ADMIN_GOOGLE_EMAILS;
    assert.equal(googleSetup(), "off");

    process.env.GOOGLE_CLIENT_ID = "client";
    process.env.GOOGLE_CLIENT_SECRET = "secret";
    process.env.ADMIN_GOOGLE_EMAILS = "owner@gmail.com";
    assert.equal(googleSetup(), "ready");
  });

  test("builds the callback address from the public site", () => {
    delete process.env.GOOGLE_REDIRECT_URI;
    assert.equal(googleRedirectUri("https://shop.example"), "https://shop.example/api/auth/google/callback");
    process.env.GOOGLE_REDIRECT_URI = "https://shop.example/custom";
    assert.equal(googleRedirectUri("http://localhost:3000"), "https://shop.example/custom");

    delete process.env.CANONICAL_ORIGIN;
    const origin = publicOrigin({
      url: "http://internal:3000/api/auth/google",
      headers: new Headers({
        "x-forwarded-proto": "https",
        "x-forwarded-host": "shop.example",
      }),
    });
    assert.equal(origin, "https://shop.example");

    const injected = publicOrigin({
      url: "http://internal:3000/api/auth/google",
      headers: new Headers({
        "x-forwarded-proto": "https",
        "x-forwarded-host": "shop.example@evil.com",
      }),
    });
    assert.equal(injected, "http://internal:3000");

    process.env.CANONICAL_ORIGIN = "https://chellshub.example";
    assert.equal(
      publicOrigin({
        url: "http://internal:3000/api/auth/google",
        headers: new Headers({
          "x-forwarded-proto": "https",
          "x-forwarded-host": "evil.example",
        }),
      }),
      "https://chellshub.example",
    );
  });

  test("does not include the rejected email in the login message", () => {
    const message = googleErrorMessage("google_denied");
    assert.ok(message);
    assert.doesNotMatch(message, /@/);
    const paused = googleErrorMessage("google_paused");
    assert.ok(paused);
    assert.doesNotMatch(paused, /@/);
  });
});
