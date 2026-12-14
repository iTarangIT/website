// Rules for the /connect form, shared by the browser form and /api/connect so
// the two cannot disagree about what is valid.

import { isValidIndianMobile } from "../otp";

export const NAME_MAX = 100;
export const ADDRESS_MAX = 500;

export type ConnectField = "name" | "phone" | "address";
export type ConnectData = Record<ConnectField, string>;
export type ConnectErrors = Partial<Record<ConnectField, string>>;

export type ConnectResult =
  | { ok: true; data: ConnectData }
  | { ok: false; errors: ConnectErrors };

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function parseConnect(body: unknown): ConnectResult {
  const input = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  const name = text(input.name);
  const phone = text(input.phone);
  const address = text(input.address);

  const errors: ConnectErrors = {};
  if (!name) errors.name = "Please enter your name";
  else if (name.length > NAME_MAX) errors.name = `Please keep this under ${NAME_MAX} characters`;
  if (!isValidIndianMobile(phone)) errors.phone = "Please enter a valid 10-digit mobile number";
  if (!address) errors.address = "Please enter your address";
  else if (address.length > ADDRESS_MAX) {
    errors.address = `Please keep this under ${ADDRESS_MAX} characters`;
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  // The last ten digits, so 0-, 91- and +91-prefixed spellings store identically.
  return {
    ok: true,
    data: { name, phone: `+91${phone.replace(/\D/g, "").slice(-10)}`, address },
  };
}

/** In-memory sliding-window limiter. Per server instance; resets on redeploy. */
export function createRateLimiter(limit: number, windowMs: number) {
  const history = new Map<string, number[]>();
  return (key: string, now = Date.now()): boolean => {
    for (const [k, times] of history) {
      if (now - times[times.length - 1] >= windowMs) history.delete(k);
    }
    const recent = (history.get(key) ?? []).filter((t) => now - t < windowMs);
    if (recent.length >= limit) return false;
    history.set(key, [...recent, now]);
    return true;
  };
}
