// Server-only. The two httpOnly cookies behind the /loanonupi OTP:
// - otp: the signed token for the code just sent (see otp-token.ts)
// - verified: proof the number passed, required by /api/connect. Signed like the
//   calculator's cookie; the name and path keep the two separate.

import type { NextResponse } from "next/server";
import { OTP_TTL_MS } from "./otp-token";

export const CONNECT_OTP_COOKIE = "itarang_connect_otp";
export const CONNECT_VERIFIED_COOKIE = "itarang_connect_verified";

const MAX_AGE_S = {
  [CONNECT_OTP_COOKIE]: OTP_TTL_MS / 1000,
  [CONNECT_VERIFIED_COOKIE]: 30 * 60,
};

const options = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/api/connect",
} as const;

export function setConnectCookie(res: NextResponse, name: keyof typeof MAX_AGE_S, value: string) {
  res.cookies.set(name, value, { ...options, maxAge: MAX_AGE_S[name] });
}

export function clearConnectCookie(res: NextResponse, name: keyof typeof MAX_AGE_S) {
  res.cookies.set(name, "", { ...options, maxAge: 0 });
}
