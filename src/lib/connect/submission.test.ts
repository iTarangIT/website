/** Unit tests for the /loanonupi form rules. Run with: npm run test:unit */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createRateLimiter, parseConnect } from "./submission";

const valid = {
  name: " Test Person ",
  phone: "98765 43210",
  city: " Lucknow ",
  state: "Uttar Pradesh",
  pincode: " 226001 ",
};

describe("parseConnect", () => {
  it("trims the text and stores the phone as +91XXXXXXXXXX", () => {
    assert.deepEqual(parseConnect(valid), {
      ok: true,
      data: {
        name: "Test Person",
        phone: "+919876543210",
        city: "Lucknow",
        state: "Uttar Pradesh",
        pincode: "226001",
      },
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
    const result = parseConnect({ name: " ", phone: "", city: " ", state: "", pincode: "" });
    assert.ok(!result.ok);
    assert.deepEqual(Object.keys(result.errors).sort(), ["city", "name", "phone", "pincode", "state"]);
  });

  it("rejects bad numbers, overlong text and non-object bodies", () => {
    assert.ok(!parseConnect({ ...valid, phone: "12345" }).ok);
    assert.ok(!parseConnect({ ...valid, phone: "1234567890" }).ok);
    assert.ok(!parseConnect({ ...valid, name: "a".repeat(101) }).ok);
    assert.ok(!parseConnect({ ...valid, city: "a".repeat(101) }).ok);
    for (const body of [null, "text", [], { name: 1, phone: 2, city: 3 }]) {
      assert.ok(!parseConnect(body).ok);
    }
  });

  it("accepts only six-digit PIN codes that do not start with 0", () => {
    for (const pincode of ["22600", "2260011", "026001", "22600a"]) {
      assert.ok(!parseConnect({ ...valid, pincode }).ok, pincode);
    }
  });

  it("accepts only states from the list", () => {
    assert.ok(!parseConnect({ ...valid, state: "Atlantis" }).ok);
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
