/** Unit tests for the signed OTP token. Run with: npm run test:unit */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkOtpToken, createOtpToken, OTP_TTL_MS } from "./otp-token";

const phone = "+919876543210";
const now = 1_800_000_000_000;

describe("OTP token", () => {
  const token = createOtpToken(phone, "123456", now) ?? "";

  it("accepts only the right code for the right number", () => {
    assert.equal(checkOtpToken(token, phone, "123456", now), "matched");
    assert.equal(checkOtpToken(token, phone, "123457", now), "mismatch");
    assert.equal(checkOtpToken(token, "+919876543211", "123456", now), "mismatch");
  });

  it("expires, and the expiry cannot be extended by editing the cookie", () => {
    const later = now + OTP_TTL_MS + 1;
    assert.equal(checkOtpToken(token, phone, "123456", later), "expired");
    const edited = `${later + OTP_TTL_MS}.${token.split(".")[1]}`;
    assert.equal(checkOtpToken(edited, phone, "123456", later), "mismatch");
  });

  it("treats a missing or malformed token as needing a new code", () => {
    for (const bad of [undefined, "", "x", "1.2.3", "abc.def"]) {
      assert.equal(checkOtpToken(bad, phone, "123456", now), "expired");
    }
  });

  it("does not contain the code or the number", () => {
    assert.ok(!token.includes("123456") && !token.includes("9876543210"));
  });
});
