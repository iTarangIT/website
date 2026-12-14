import { randomInt } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getClientIp } from "@/lib/calc-gate";
import { CONNECT_OTP_COOKIE, setConnectCookie } from "@/lib/connect/cookies";
import { createOtpToken } from "@/lib/connect/otp-token";
import { createRateLimiter, parseConnect } from "@/lib/connect/submission";
import { sendMsg91Otp } from "@/lib/otp/msg91";

export const runtime = "nodejs";

const HOUR_MS = 60 * 60 * 1000;
// Every send costs an SMS and reaches someone's phone.
const allowPhone = createRateLimiter(5, HOUR_MS);
const allowIp = createRateLimiter(30, HOUR_MS);

// Takes the whole form, so a code is only ever sent for a submittable one.
export async function POST(req: NextRequest) {
  const result = parseConnect(await req.json().catch(() => null));
  if (!result.ok) {
    return NextResponse.json({ success: false, errors: result.errors }, { status: 400 });
  }
  if (!allowIp(getClientIp(req)) || !allowPhone(result.data.phone)) {
    return NextResponse.json(
      { success: false, error: "Too many OTP requests. Please try again later." },
      { status: 429 },
    );
  }

  const code = String(randomInt(100_000, 1_000_000));
  // Null without CALC_GATE_SECRET: don't send a code that could never be checked.
  const token = createOtpToken(result.data.phone, code);
  if (!token || !(await sendMsg91Otp(result.data.phone, code))) {
    return NextResponse.json(
      { success: false, error: "We couldn't send the OTP. Please try again." },
      { status: 502 },
    );
  }
  const res = NextResponse.json({ success: true });
  setConnectCookie(res, CONNECT_OTP_COOKIE, token);
  return res;
}
