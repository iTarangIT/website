/** Unit tests for the MSG91 client. No network: fetch is stubbed. Run with: npm run test:unit */
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { sendMsg91Otp, verifyMsg91Otp } from "./msg91";

const realFetch = globalThis.fetch;
const realError = console.error;
let calls: { url: URL; init?: RequestInit }[] = [];
let logged = "";

function reply(body: unknown) {
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    calls.push({ url: new URL(url), init });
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
  it("sends one six-digit code as both the OTP and the template's var1, keeping the key out of the URL", async () => {
    reply({ type: "success", request_id: "1" });
    assert.equal(await sendMsg91Otp("+919876543210"), true);
    const { url, init } = calls[0];
    assert.equal(url.searchParams.get("mobile"), "919876543210");
    assert.equal(url.searchParams.get("template_id"), "test-template");
    const otp = url.searchParams.get("otp");
    assert.match(otp ?? "", /^\d{6}$/);
    assert.deepEqual(JSON.parse(String(init?.body)), { var1: otp });
    assert.equal(init?.method, "POST");
    assert.equal((init?.headers as Record<string, string>).authkey, "test-key");
    assert.ok(!url.href.includes("test-key"));
  });

  it("treats HTTP 200 with type error as a failure, without logging the number", async () => {
    reply({ type: "error", message: "bad number 919876543210" });
    assert.equal(await sendMsg91Otp("+919876543210"), false);
    assert.ok(logged.length > 0 && !logged.includes("9876543210"));
  });

  it("fails without calling MSG91 when it is not configured", async () => {
    reply({ type: "success" });
    delete process.env.MSG91_AUTH_KEY;
    assert.equal(await sendMsg91Otp("+919876543210"), false);
    assert.equal(calls.length, 0);
  });
});

describe("verifyMsg91Otp", () => {
  const cases = [
    [{ type: "success", message: "OTP verified success" }, "matched"],
    [{ type: "error", message: "OTP not match" }, "mismatch"],
    [{ type: "error", message: "OTP expired" }, "expired"],
    [{ type: "error", message: "Mobile no. not found" }, "expired"],
    [{ type: "error", message: "Mobile no. already verified" }, "expired"],
    [{ type: "error", message: "Invalid authkey", code: "201" }, "error"],
    [null, "error"],
  ] as const;
  for (const [body, expected] of cases) {
    it(`${body?.message ?? "an empty reply"} -> ${expected}`, async () => {
      reply(body);
      assert.equal(await verifyMsg91Otp("+919876543210", "123456"), expected);
    });
  }
});
