// Server-only MSG91 SMS client, used to deliver the /loanonupi OTP. (The loan
// calculator has its own provider, two-factor.ts.)
//
// Our DLT-approved template is an ordinary SMS template holding the code in
// ##var1##, so this uses MSG91's SMS ("Flow") API. MSG91's separate OTP API
// rejects it with "Template ID Missing or Invalid Template". Flow only delivers
// the message: the code is created and checked by us, see connect/otp-token.ts.
//
// "success" means MSG91 queued the request, not that the SMS arrived; it says
// the same for a template id that does not exist. Delivery failures appear only
// in the MSG91 dashboard.

const FLOW_URL = "https://control.msg91.com/api/v5/flow";

function logFailure(message: string) {
  // Mask digits: a provider message can echo the customer's number.
  console.error(`[msg91] send failed: ${message.replace(/\d{6,}/g, "[number]")}`);
}

/** Sends the code to +91XXXXXXXXXX. True once MSG91 has accepted the request. */
export async function sendMsg91Otp(e164Phone: string, code: string): Promise<boolean> {
  const authkey = process.env.MSG91_AUTH_KEY?.trim();
  const templateId = process.env.MSG91_CONSENT_OTP_TEMPLATE_ID?.trim();
  if (!authkey || !templateId) {
    logFailure("MSG91_AUTH_KEY or MSG91_CONSENT_OTP_TEMPLATE_ID is not set");
    return false;
  }
  try {
    const res = await fetch(FLOW_URL, {
      method: "POST",
      headers: { authkey, accept: "application/json", "content-type": "application/json" },
      body: JSON.stringify({
        template_id: templateId,
        short_url: "0",
        realTimeResponse: "1",
        recipients: [{ mobiles: e164Phone.replace(/\D/g, ""), var1: code }],
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    // Failures also arrive as HTTP 200, so check `type`.
    const data = (await res.json()) as { type?: string; message?: string } | null;
    if (data?.type === "success") return true;
    logFailure(data?.message ?? "empty reply");
  } catch {
    logFailure("network or parse error");
  }
  return false;
}
