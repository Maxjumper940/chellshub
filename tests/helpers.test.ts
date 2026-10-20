import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, describe, test } from "node:test";
import { accessFromIdentity, decideGoogleLogin } from "../src/lib/access.ts";
import { resetDbForTests, getDb } from "../src/lib/db.ts";
import { createHelper, getHelper, getHelperByEmail, listHelpers, removeHelper, setHelperPaused, updateHelper } from "../src/lib/helpers.ts";
import { normalizeSections } from "../src/lib/sections.ts";

delete process.env.SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
delete process.env.VERCEL;

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "chellshub-helpers-"));
process.env.DATA_DIR = temp;
process.env.ADMIN_GOOGLE_EMAILS = "owner@gmail.com";

after(() => {
  resetDbForTests();
  fs.rmSync(temp, { recursive: true, force: true });
});

function google(email: string) {
  return { username: email, email };
}

describe("helpers", { concurrency: 1 }, () => {
  test("keeps owners on every section and helpers on the ones they were given", async () => {
    assert.deepEqual(normalizeSections(["orders", "billing", "products", "orders"]), ["products", "orders"]);

    const ada = await createHelper({
      email: "Ada@Gmail.com",
      name: "Ada",
      sections: ["orders"],
    });
    assert.equal(ada.email, "ada@gmail.com");
    assert.equal((await getHelperByEmail("ADA@gmail.com"))?.id, ada.id);
    assert.deepEqual(ada.sections, ["orders"]);

    const ownerSession = { username: "owner@gmail.com", provider: "google" as const, email: "owner@gmail.com" };
    assert.equal(accessFromIdentity(ownerSession, google("owner@gmail.com"), ada)?.kind, "owner");
    assert.deepEqual(accessFromIdentity(ownerSession, null, null)?.sections, ["products", "orders"]);
    assert.deepEqual(accessFromIdentity({ username: "admin", provider: "password" }, null, null)?.sections, [
      "products",
      "orders",
    ]);

    const helperAccess = accessFromIdentity(null, google("ada@gmail.com"), ada);
    assert.equal(helperAccess?.kind, "helper");
    assert.deepEqual(helperAccess?.sections, ["orders"]);
    const ordersLogin = decideGoogleLogin("ada@gmail.com", ada);
    assert.equal(ordersLogin.ok, true);
    if (ordersLogin.ok) assert.equal(ordersLogin.redirectTo, "/admin/orders");
    const ownerLogin = decideGoogleLogin("owner@gmail.com", ada);
    assert.equal(ownerLogin.ok, true);
    if (ownerLogin.ok) assert.equal(ownerLogin.redirectTo, "/admin");

    const productsOnly = await updateHelper(ada.id, { email: ada.email, name: "Ada", sections: ["products"] });
    assert.deepEqual(productsOnly?.sections, ["products"]);
    const productsLogin = decideGoogleLogin("ada@gmail.com", productsOnly);
    assert.equal(productsLogin.ok, true);
    if (productsLogin.ok) assert.equal(productsLogin.redirectTo, "/admin");

    getDb().prepare("UPDATE helpers SET sections = ? WHERE id = ?").run("billing,orders", ada.id);
    const cleaned = await getHelper(ada.id);
    assert.deepEqual(cleaned?.sections, ["orders"]);

    const cleared = await updateHelper(ada.id, { email: ada.email, name: "", sections: [] });
    assert.equal(accessFromIdentity(null, google("ada@gmail.com"), cleared), null);
    const denied = decideGoogleLogin("ada@gmail.com", cleared);
    assert.equal(denied.ok, false);
    if (!denied.ok) assert.equal(denied.error, "google_denied");

    const paused = await setHelperPaused(ada.id, true);
    assert.equal(paused?.paused, true);
    assert.equal(accessFromIdentity(null, google("ada@gmail.com"), paused), null);
    const pauseDecision = decideGoogleLogin("ada@gmail.com", { ...ada, paused: true, sections: ["products"] });
    assert.equal(pauseDecision.ok, false);
    if (!pauseDecision.ok) assert.equal(pauseDecision.error, "google_paused");

    const resumed = await setHelperPaused(ada.id, false);
    assert.equal(resumed?.paused, false);

    await assert.rejects(() => createHelper({ email: "ada@gmail.com", name: "", sections: ["products"] }));
    assert.equal((await listHelpers()).length, 1);
    assert.equal(await removeHelper(ada.id), true);
    assert.equal(await getHelperByEmail("ada@gmail.com"), null);
    assert.equal(accessFromIdentity(null, google("ada@gmail.com"), null), null);
    assert.equal(await removeHelper(ada.id), false);
  });
});
