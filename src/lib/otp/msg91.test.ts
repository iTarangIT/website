/** Unit tests for the MSG91 client. No network: fetch is stubbed. Run with: npm run test:unit */
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { sendMsg91Otp } from "./msg91";

const realFetch = globalThis.fetch;
const realError = console.error;
let calls: { url: string; init?: RequestInit }[] = [];
let logged = "";

function reply(body: unknown) {
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return new Response(JSON.stringify(body));
  }) as typeof fetch;
}

beforeEach(() => {
  calls = [];
  logged = "";
  console.error = (...args: unknown[]) => void (logged += args.join(" "));
  process.env.MSG91_AUTH_KEY = "test-key";
  process.env.MSG91_CONSENT_OTP_TEMPLATE_ID = "test-template";
});
afterEach(() => {
  globalThis.fetch = realFetch;
  console.error = realError;
});

describe("sendMsg91Otp", () => {
  it("sends the code as var1 of the SMS template, with nothing sensitive in the URL", async () => {
    reply({ type: "success", message: "1" });
    assert.equal(await sendMsg91Otp("+919876543210", "123456"), true);
    const { url, init } = calls[0];
    assert.equal(url, "https://control.msg91.com/api/v5/flow");
    assert.equal(init?.method, "POST");
    assert.equal((init?.headers as Record<string, string>).authkey, "test-key");
    const body = JSON.parse(String(init?.body));
    assert.equal(body.template_id, "test-template");
    assert.deepEqual(body.recipients, [{ mobiles: "919876543210", var1: "123456" }]);
  });

  it("treats HTTP 200 with type error as a failure, without logging the number", async () => {
    reply({ type: "error", message: "bad number 919876543210" });
    assert.equal(await sendMsg91Otp("+919876543210", "123456"), false);
    assert.ok(logged.length > 0 && !logged.includes("9876543210"));
  });

  it("fails on an unreadable reply", async () => {
    reply(null);
    assert.equal(await sendMsg91Otp("+919876543210", "123456"), false);
  });

  it("fails without calling MSG91 when it is not configured", async () => {
    reply({ type: "success" });
    delete process.env.MSG91_AUTH_KEY;
    assert.equal(await sendMsg91Otp("+919876543210", "123456"), false);
    assert.equal(calls.length, 0);
  });
});
