import assert from "node:assert/strict";
import { afterEach, describe, test } from "node:test";
import { passwordVersion, readSession, signSession } from "../src/lib/session-token.ts";

const previous = {
  hash: process.env.ADMIN_PASSWORD_HASH,
  secret: process.env.SESSION_SECRET,
};

afterEach(() => {
  process.env.ADMIN_PASSWORD_HASH = previous.hash;
  process.env.SESSION_SECRET = previous.secret;
});

describe("login session", () => {
  test("accepts a current session and rejects an old password or bad token", async () => {
    process.env.SESSION_SECRET = "s".repeat(40);
    process.env.ADMIN_PASSWORD_HASH = "a".repeat(20);
    const token = await signSession("admin");
    assert.deepEqual(await readSession(token), { username: "admin" });

    process.env.ADMIN_PASSWORD_HASH = "b".repeat(20);
    assert.notEqual(passwordVersion(), "a".repeat(16));
    assert.equal(await readSession(token), null);
    assert.equal(await readSession("not-a-token"), null);
  });

  test("does not accept a session when the secret is too short", async () => {
    process.env.SESSION_SECRET = "short";
    process.env.ADMIN_PASSWORD_HASH = "a".repeat(20);
    assert.equal(await readSession("anything"), null);
  });
});
