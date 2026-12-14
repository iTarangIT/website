import { NextRequest, NextResponse } from "next/server";
import { getClientIp, signVerifiedCookie } from "@/lib/calc-gate";
import {
  CONNECT_OTP_COOKIE,
  CONNECT_VERIFIED_COOKIE,
  clearConnectCookie,
  setConnectCookie,
} from "@/lib/connect/cookies";
import { checkOtpToken } from "@/lib/connect/otp-token";
import { createRateLimiter } from "@/lib/connect/submission";
import { isValidIndianMobile } from "@/lib/otp";

export const runtime = "nodejs";

// Stops someone guessing their way through the six digits.
const allowPhone = createRateLimiter(5, 10 * 60 * 1000);
const allowIp = createRateLimiter(60, 60 * 60 * 1000);

function fail(status: number, error: string) {
  return NextResponse.json({ success: false, error }, { status });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const rawPhone = typeof body?.phone === "string" ? body.phone : "";
  const otp = typeof body?.otp === "string" ? body.otp.trim() : "";
  if (!isValidIndianMobile(rawPhone)) return fail(400, "Please enter a valid mobile number.");
  if (!/^\d{6}$/.test(otp)) return fail(400, "Please enter the 6-digit OTP.");
  const phone = `+91${rawPhone.replace(/\D/g, "").slice(-10)}`;

  if (!allowIp(getClientIp(req)) || !allowPhone(phone)) {
    return fail(429, "Too many attempts. Please wait 10 minutes and try again.");
  }

  const verdict = checkOtpToken(req.cookies.get(CONNECT_OTP_COOKIE)?.value, phone, otp);
  if (verdict === "mismatch") return fail(400, "Incorrect OTP. Please check and try again.");
  if (verdict === "expired") return fail(400, "This OTP is no longer valid. Please request a new one.");

  const signed = signVerifiedCookie(phone);
  if (!signed) return fail(502, "We couldn't verify the OTP. Please try again.");

  const res = NextResponse.json({ success: true });
  clearConnectCookie(res, CONNECT_OTP_COOKIE);
  setConnectCookie(res, CONNECT_VERIFIED_COOKIE, signed);
  return res;
}
