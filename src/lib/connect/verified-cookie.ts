// Server-only. Proof that a phone number passed the OTP, carried from
// /api/connect/otp/verify to /api/connect in a signed httpOnly cookie. Signing
// is shared with the calculator; the name and path keep the two separate.

import type { NextResponse } from "next/server";

export const CONNECT_VERIFIED_COOKIE = "itarang_connect_verified";

const options = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/api/connect",
} as const;

export function setConnectVerified(res: NextResponse, signed: string) {
  res.cookies.set(CONNECT_VERIFIED_COOKIE, signed, { ...options, maxAge: 30 * 60 });
}

export function clearConnectVerified(res: NextResponse) {
  res.cookies.set(CONNECT_VERIFIED_COOKIE, "", { ...options, maxAge: 0 });
}
