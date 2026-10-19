import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { clearFailures, isRateLimited, recordFailure } from "../src/lib/rate-limit.ts";

describe("login rate limit", () => {
  test("blocks a key after too many failures and clears it", () => {
    const key = `test-${crypto.randomUUID()}`;
    assert.equal(isRateLimited([key], 3), false);
    recordFailure([key]);
    recordFailure([key]);
    recordFailure([key]);
    assert.equal(isRateLimited([key], 3), true);
    clearFailures([key]);
    assert.equal(isRateLimited([key], 3), false);
  });
});
