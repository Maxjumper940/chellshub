import assert from "node:assert/strict";
import { afterEach, describe, test } from "node:test";
import {
  passwordVersion,
  readCustomerSession,
  readGoogleIdentity,
  readSession,
  signCustomerSession,
  signSession,
} from "../src/lib/session-token.ts";

const previous = {
  hash: process.env.ADMIN_PASSWORD_HASH,
  secret: process.env.SESSION_SECRET,
  emails: process.env.ADMIN_GOOGLE_EMAILS,
};

function restore(name: "ADMIN_PASSWORD_HASH" | "SESSION_SECRET" | "ADMIN_GOOGLE_EMAILS", value: string | undefined) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

afterEach(() => {
  restore("ADMIN_PASSWORD_HASH", previous.hash);
  restore("SESSION_SECRET", previous.secret);
  restore("ADMIN_GOOGLE_EMAILS", previous.emails);
});

describe("login session", () => {
  test("accepts a current session and rejects an old password or bad token", async () => {
    process.env.SESSION_SECRET = "s".repeat(40);
    process.env.ADMIN_PASSWORD_HASH = "a".repeat(20);
    const token = await signSession("admin");
    assert.deepEqual(await readSession(token), { username: "admin", provider: "password" });

    process.env.ADMIN_PASSWORD_HASH = "b".repeat(20);
    assert.notEqual(passwordVersion(), "a".repeat(16));
    assert.equal(await readSession(token), null);
    assert.equal(await readSession("not-a-token"), null);
  });

  test("keeps a Google session only while that email stays on the owner list", async () => {
    process.env.SESSION_SECRET = "s".repeat(40);
    process.env.ADMIN_GOOGLE_EMAILS = "Owner@Gmail.com, other@shop.test";
    const token = await signSession({
      username: "owner@gmail.com",
      provider: "google",
      email: "Owner@Gmail.com",
    });
    assert.deepEqual(await readSession(token), {
      username: "owner@gmail.com",
      provider: "google",
      email: "owner@gmail.com",
    });

    process.env.ADMIN_GOOGLE_EMAILS = "other@shop.test";
    assert.equal(await readSession(token), null);
    assert.deepEqual(await readGoogleIdentity(token), {
      username: "owner@gmail.com",
      email: "owner@gmail.com",
    });
  });

  test("reads a helper Google cookie without treating it as an owner session", async () => {
    process.env.SESSION_SECRET = "s".repeat(40);
    process.env.ADMIN_GOOGLE_EMAILS = "owner@gmail.com";
    const token = await signSession({
      username: "ada@gmail.com",
      provider: "google",
      email: "Ada@gmail.com",
    });
    assert.equal(await readSession(token), null);
    assert.deepEqual(await readGoogleIdentity(token), {
      username: "ada@gmail.com",
      email: "ada@gmail.com",
    });
    assert.equal(await readGoogleIdentity(await signSession("admin")), null);
  });

  test("keeps a customer sign-in out of the admin cookie", async () => {
    process.env.SESSION_SECRET = "s".repeat(40);
    process.env.ADMIN_GOOGLE_EMAILS = "owner@gmail.com";
    const customer = await signCustomerSession({ email: "Buyer@Gmail.com", name: "Ada Buyer" });
    assert.equal(await readSession(customer), null);
    assert.equal(await readGoogleIdentity(customer), null);
    assert.deepEqual(await readCustomerSession(customer), { email: "buyer@gmail.com", name: "Ada Buyer" });

    const admin = await signSession({
      username: "owner@gmail.com",
      provider: "google",
      email: "owner@gmail.com",
    });
    assert.equal(await readCustomerSession(admin), null);
    assert.ok(await readSession(admin));
    assert.equal(await readCustomerSession(await signSession("admin")), null);
  });

  test("does not accept a session when the secret is too short", async () => {
    process.env.SESSION_SECRET = "short";
    process.env.ADMIN_PASSWORD_HASH = "a".repeat(20);
    assert.equal(await readSession("anything"), null);
  });
});
