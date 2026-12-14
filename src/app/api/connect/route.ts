import { NextRequest, NextResponse } from "next/server";
import { getClientIp, verifyVerifiedCookie } from "@/lib/calc-gate";
import { CONNECT_VERIFIED_COOKIE, clearConnectCookie } from "@/lib/connect/cookies";
import { createRateLimiter, parseConnect } from "@/lib/connect/submission";
import { db } from "@/lib/db";
import { connectLeads } from "@/lib/db/schema";

export const runtime = "nodejs"; // postgres-js cannot run on the edge runtime

const HOUR_MS = 60 * 60 * 1000;
const allowPhone = createRateLimiter(10, HOUR_MS);
// Generous: Indian mobile carriers put many people behind one IP address.
const allowIp = createRateLimiter(60, HOUR_MS);

export async function POST(req: NextRequest) {
  const result = parseConnect(await req.json().catch(() => null));
  if (!result.ok) {
    return NextResponse.json({ success: false, errors: result.errors }, { status: 400 });
  }

  // The number must have passed the OTP: see otp/verify/route.ts.
  const cookie = req.cookies.get(CONNECT_VERIFIED_COOKIE)?.value;
  if (!verifyVerifiedCookie(cookie, result.data.phone)) {
    return NextResponse.json(
      {
        success: false,
        code: "verification_required",
        error: "Please verify your mobile number with an OTP.",
      },
      { status: 403 },
    );
  }

  if (!allowIp(getClientIp(req)) || !allowPhone(result.data.phone)) {
    return NextResponse.json(
      { success: false, error: "Too many attempts. Please try again later." },
      { status: 429 },
    );
  }

  try {
    await db.insert(connectLeads).values(result.data);
  } catch (e) {
    // Never log the error itself: Drizzle's message includes the query
    // parameters, which here are a person's name, phone and location.
    const cause = e instanceof Error ? (e.cause as { code?: string } | undefined) : undefined;
    console.error(`[connect] saving a submission failed (code: ${cause?.code ?? "unknown"})`);
    return NextResponse.json(
      { success: false, error: "We couldn't save your details. Please try again." },
      { status: 500 },
    );
  }

  // One verification, one entry. Kept on a failed save so a retry needs no new OTP.
  const res = NextResponse.json({ success: true });
  clearConnectCookie(res, CONNECT_VERIFIED_COOKIE);
  return res;
}
