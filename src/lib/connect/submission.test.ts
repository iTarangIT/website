/** Unit tests for the /connect form rules. Run with: npm run test:unit */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createRateLimiter, parseConnect } from "./submission";

const valid = { name: " Test Person ", phone: "98765 43210", address: " 1 Example Road, Delhi " };

describe("parseConnect", () => {
  it("trims the text and stores the phone as +91XXXXXXXXXX", () => {
    assert.deepEqual(parseConnect(valid), {
      ok: true,
      data: { name: "Test Person", phone: "+919876543210", address: "1 Example Road, Delhi" },
    });
  });

  it("stores every accepted spelling of a number the same way", () => {
    for (const phone of ["9876543210", "09876543210", "+91 98765-43210", "919876543210"]) {
      const result = parseConnect({ ...valid, phone });
      assert.ok(result.ok, phone);
      assert.equal(result.data.phone, "+919876543210");
    }
  });

  it("reports each blank field", () => {
    const result = parseConnect({ name: " ", phone: "", address: "" });
    assert.ok(!result.ok);
    assert.deepEqual(Object.keys(result.errors).sort(), ["address", "name", "phone"]);
  });

  it("rejects bad numbers, overlong text and non-object bodies", () => {
    assert.ok(!parseConnect({ ...valid, phone: "12345" }).ok);
    assert.ok(!parseConnect({ ...valid, phone: "1234567890" }).ok);
    assert.ok(!parseConnect({ ...valid, name: "a".repeat(101) }).ok);
    assert.ok(!parseConnect({ ...valid, address: "a".repeat(501) }).ok);
    for (const body of [null, "text", [], { name: 1, phone: 2, address: 3 }]) {
      assert.ok(!parseConnect(body).ok);
    }
  });
});

describe("createRateLimiter", () => {
  it("blocks past the limit, per key, until the window passes", () => {
    const allow = createRateLimiter(2, 1000);
    assert.equal(allow("a", 0), true);
    assert.equal(allow("a", 1), true);
    assert.equal(allow("a", 2), false);
    assert.equal(allow("b", 2), true);
    assert.equal(allow("a", 1002), true);
  });
});
