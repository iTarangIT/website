import { NextRequest, NextResponse } from "next/server";
import { getClientIp } from "@/lib/calc-gate";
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
  if (!(await sendMsg91Otp(result.data.phone))) {
    return NextResponse.json(
      { success: false, error: "We couldn't send the OTP. Please try again." },
      { status: 502 },
    );
  }
  return NextResponse.json({ success: true });
}
