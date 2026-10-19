import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { afterEach, describe, test } from "node:test";
import { authConfigError, verifyPassword } from "../src/lib/password.ts";

const require = createRequire(import.meta.url);
const bcrypt = require("bcryptjs") as { hashSync: (password: string, rounds: number) => string };

const previous = {
  hash: process.env.ADMIN_PASSWORD_HASH,
  secret: process.env.SESSION_SECRET,
  username: process.env.ADMIN_USERNAME,
};

function restore(name: "ADMIN_PASSWORD_HASH" | "SESSION_SECRET" | "ADMIN_USERNAME", value: string | undefined) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

afterEach(() => {
  restore("ADMIN_PASSWORD_HASH", previous.hash);
  restore("SESSION_SECRET", previous.secret);
  restore("ADMIN_USERNAME", previous.username);
});

describe("owner password", { concurrency: 1 }, () => {
  test("asks for setup when secrets are missing", () => {
    delete process.env.SESSION_SECRET;
    delete process.env.ADMIN_PASSWORD_HASH;
    const message = authConfigError();
    assert.ok(message);
    assert.match(message, /SESSION_SECRET/);
  });

  test("accepts a base64 hash and rejects the wrong password", async () => {
    const hash = bcrypt.hashSync("test-password", 4);
    process.env.SESSION_SECRET = "s".repeat(40);
    process.env.ADMIN_PASSWORD_HASH = Buffer.from(hash, "utf8").toString("base64");
    process.env.ADMIN_USERNAME = "owner";
    assert.equal(authConfigError(), null);
    assert.equal(await verifyPassword("owner", "test-password"), true);
    assert.equal(await verifyPassword("owner", "wrong-password"), false);
    assert.equal(await verifyPassword("someone", "test-password"), false);
  });

  test("also accepts a raw bcrypt hash", async () => {
    const hash = bcrypt.hashSync("test-password", 4);
    process.env.SESSION_SECRET = "s".repeat(40);
    process.env.ADMIN_PASSWORD_HASH = hash;
    delete process.env.ADMIN_USERNAME;
    assert.equal(await verifyPassword("admin", "test-password"), true);
  });
});
