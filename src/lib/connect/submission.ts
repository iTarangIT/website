// Rules for the /loanonupi form, shared by the browser form and /api/connect so
// the two cannot disagree about what is valid.

import { ALL_STATES } from "../dealers/india-states";
import { isValidIndianMobile } from "../otp";

export const NAME_MAX = 100;
export const CITY_MAX = 100;

/** In the order the form shows them. */
export const CONNECT_FIELDS = ["name", "phone", "city", "state", "pincode"] as const;
export type ConnectField = (typeof CONNECT_FIELDS)[number];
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
  const city = text(input.city);
  const state = text(input.state);
  const pincode = text(input.pincode);

  const errors: ConnectErrors = {};
  if (!name) errors.name = "Please enter your name";
  else if (name.length > NAME_MAX) errors.name = `Please keep this under ${NAME_MAX} characters`;
  if (!isValidIndianMobile(phone)) errors.phone = "Please enter a valid 10-digit mobile number";
  if (!city) errors.city = "Please enter your city";
  else if (city.length > CITY_MAX) errors.city = `Please keep this under ${CITY_MAX} characters`;
  if (!ALL_STATES.includes(state)) errors.state = "Please select your state";
  if (!/^[1-9][0-9]{5}$/.test(pincode)) errors.pincode = "Please enter a valid 6-digit PIN code";
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  // The last ten digits, so 0-, 91- and +91-prefixed spellings store identically.
  return {
    ok: true,
    data: { name, phone: `+91${phone.replace(/\D/g, "").slice(-10)}`, city, state, pincode },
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
