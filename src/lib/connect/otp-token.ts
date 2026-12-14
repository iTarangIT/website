// Server-only. Lets /loanonupi check an OTP without storing it: the browser holds
// a cookie with an HMAC over the number, the code and the expiry. It reveals
// nothing without the server's secret, and works across server instances.
// Guessing is limited by the rate limiter in api/connect/otp/verify.

import { timingSafeEqual } from "crypto";
import { gateHmac } from "../calc-gate";

export const OTP_TTL_MS = 10 * 60 * 1000; // the SMS says 10 minutes

function sign(phone: string, code: string, expires: number): string | null {
  return gateHmac(`connect-otp.${phone}.${code}.${expires}`);
}

/** Null when the signing secret is not configured. */
export function createOtpToken(phone: string, code: string, now = Date.now()): string | null {
  const expires = now + OTP_TTL_MS;
  const signature = sign(phone, code, expires);
  return signature && `${expires}.${signature}`;
}

/** "expired" also covers a missing or malformed token: all need a new code. */
export function checkOtpToken(
  token: string | undefined,
  phone: string,
  code: string,
  now = Date.now(),
): "matched" | "mismatch" | "expired" {
  const match = /^(\d+)\.([0-9a-f]{64})$/.exec(token ?? "");
  if (!match || now > Number(match[1])) return "expired";
  const expected = sign(phone, code, Number(match[1]));
  if (!expected) return "expired";
  return timingSafeEqual(Buffer.from(match[2]), Buffer.from(expected)) ? "matched" : "mismatch";
}
