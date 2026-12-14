// Server-only MSG91 SMS OTP client, used by /connect. (The loan calculator has
// its own provider, two-factor.ts.)
//
// MSG91 generates, sends and stores the code and checks it by mobile number, so
// there is no session to keep here and it works across server instances.
// MSG91 reports failures as HTTP 200 with type "error": always check `type`.

const BASE = "https://control.msg91.com/api/v5/otp";
const OTP_LENGTH = "6";
const OTP_EXPIRY_MINUTES = "10";

interface Msg91Response {
  type?: string;
  message?: string;
}

async function call(
  path: string,
  params: Record<string, string>,
  method: "GET" | "POST",
): Promise<Msg91Response | null> {
  const authkey = process.env.MSG91_AUTH_KEY?.trim();
  if (!authkey) return { type: "error", message: "MSG91_AUTH_KEY is not set" };
  try {
    const res = await fetch(`${BASE}${path}?${new URLSearchParams(params)}`, {
      method,
      headers: { authkey, "content-type": "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    return (await res.json()) as Msg91Response | null;
  } catch {
    return null;
  }
}

function logFailure(action: string, data: Msg91Response | null) {
  // Mask digits: a provider message can echo the customer's number.
  const reason = (data?.message ?? "network or parse error").replace(/\d{6,}/g, "[number]");
  console.error(`[msg91] ${action} failed: ${reason}`);
}

/** Sends a new code to +91XXXXXXXXXX. True once MSG91 has accepted the request. */
export async function sendMsg91Otp(e164Phone: string): Promise<boolean> {
  const templateId = process.env.MSG91_CONSENT_OTP_TEMPLATE_ID?.trim();
  if (!templateId) {
    logFailure("send", { message: "MSG91_CONSENT_OTP_TEMPLATE_ID is not set" });
    return false;
  }
  const data = await call(
    "",
    {
      template_id: templateId,
      mobile: e164Phone.replace(/\D/g, ""),
      otp_length: OTP_LENGTH,
      otp_expiry: OTP_EXPIRY_MINUTES,
      realTimeResponse: "1",
    },
    "POST",
  );
  if (data?.type === "success") return true;
  logFailure("send", data);
  return false;
}

export type Msg91Verdict = "matched" | "mismatch" | "expired" | "error";

/** "expired" also covers a code already used or never sent: all need a new one. */
export async function verifyMsg91Otp(e164Phone: string, otp: string): Promise<Msg91Verdict> {
  const data = await call("/verify", { mobile: e164Phone.replace(/\D/g, ""), otp }, "GET");
  if (data?.type === "success") return "matched";
  const message = data?.message ?? "";
  if (/not match/i.test(message)) return "mismatch";
  if (/expired|not found|already verified/i.test(message)) return "expired";
  logFailure("verify", data);
  return "error";
}
