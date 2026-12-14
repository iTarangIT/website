import { NextRequest, NextResponse } from "next/server";
import { getClientIp, signVerifiedCookie } from "@/lib/calc-gate";
import { createRateLimiter } from "@/lib/connect/submission";
import { setConnectVerified } from "@/lib/connect/verified-cookie";
import { isValidIndianMobile } from "@/lib/otp";
import { verifyMsg91Otp } from "@/lib/otp/msg91";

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

  const verdict = await verifyMsg91Otp(phone, otp);
  if (verdict === "mismatch") return fail(400, "Incorrect OTP. Please check and try again.");
  if (verdict === "expired") return fail(400, "This OTP is no longer valid. Please request a new one.");

  const signed = verdict === "matched" ? signVerifiedCookie(phone) : null;
  if (!signed) return fail(502, "We couldn't verify the OTP. Please try again.");

  const res = NextResponse.json({ success: true });
  setConnectVerified(res, signed);
  return res;
}
