"use client";

import { useEffect, useState } from "react";
import { CheckCircle } from "lucide-react";
import Button from "@/components/ui/Button";
import OtpInput from "@/components/shared/OtpInput";
import Input from "@/components/ui/Input";
import { siteConfig } from "@/data/site";
import { EVENTS, trackEvent } from "@/lib/analytics";
import { ALL_STATES } from "@/lib/dealers/india-states";
import { maskPhone } from "@/lib/otp";
import {
  CITY_MAX,
  CONNECT_FIELDS,
  NAME_MAX,
  parseConnect,
  type ConnectData,
  type ConnectErrors,
  type ConnectField,
} from "@/lib/connect/submission";

const SAVE_ERROR = "We couldn't save your details. Please try again.";
const RESEND_SECONDS = 30;
const labelClass = "block text-sm font-medium text-gray-700 mb-1";

interface Reply {
  success: boolean;
  error?: string;
  code?: string;
  errors?: ConnectErrors;
}

async function post(path: string, body: object, fallbackError: string): Promise<Reply> {
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const reply = (await res.json()) as Reply | null;
    if (res.ok && reply?.success) return reply;
    return { ...reply, success: false, error: reply?.errors ? undefined : (reply?.error ?? fallbackError) };
  } catch {
    return { success: false, error: fallbackError };
  }
}

export default function ConnectForm() {
  const [values, setValues] = useState<ConnectData>({
    name: "",
    phone: "",
    city: "",
    state: "",
    pincode: "",
  });
  const [errors, setErrors] = useState<ConnectErrors>({});
  const [formError, setFormError] = useState("");
  const [step, setStep] = useState<"details" | "otp" | "done">("details");
  const [busy, setBusy] = useState(false);
  // The checked details the OTP was sent for; exactly these are saved.
  const [pending, setPending] = useState<ConnectData | null>(null);
  const [otp, setOtp] = useState("");
  // The number is verified but saving failed: retry the save, not the OTP.
  const [verified, setVerified] = useState(false);
  const [resendIn, setResendIn] = useState(0);

  // Pressing Back from the destination can restore this page exactly as it was
  // left, with everything still disabled. Make it usable again.
  useEffect(() => {
    const onPageShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      setStep("details");
      setBusy(false);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  const requestOtp = async (data: ConnectData) => {
    setBusy(true);
    setFormError("");
    setOtp("");
    const reply = await post("/api/connect/otp/send", data, "We couldn't send the OTP. Please try again.");
    setBusy(false);
    if (!reply.success) {
      setErrors(reply.errors ?? {});
      setFormError(reply.error ?? "");
      return;
    }
    setPending(data);
    setVerified(false);
    setResendIn(RESEND_SECONDS);
    setStep("otp");
  };

  const handleDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const result = parseConnect(values);
    setErrors(result.ok ? {} : result.errors);
    if (!result.ok) {
      setFormError("");
      const first = CONNECT_FIELDS.find((f) => result.errors[f]);
      document.getElementById(`connect-${first}`)?.focus();
      return;
    }
    await requestOtp(result.data);
  };

  const save = async (data: ConnectData) => {
    const reply = await post("/api/connect", data, SAVE_ERROR);
    if (!reply.success) {
      setFormError(reply.error ?? SAVE_ERROR);
      if (reply.code === "verification_required") {
        setVerified(false);
        setOtp("");
      }
      setBusy(false);
      return;
    }
    trackEvent(EVENTS.connectSubmit);
    if (siteConfig.connectRedirectUrl) {
      // Stays busy: the page is about to be replaced.
      window.location.assign(siteConfig.connectRedirectUrl);
    } else {
      setStep("done");
    }
  };

  const submitOtp = async (code: string) => {
    if (busy || !pending) return;
    if (!verified && code.length !== 6) return;
    setBusy(true);
    setFormError("");
    if (!verified) {
      const reply = await post(
        "/api/connect/otp/verify",
        { phone: pending.phone, otp: code },
        "We couldn't verify the OTP. Please try again.",
      );
      if (!reply.success) {
        setFormError(reply.error ?? "");
        setOtp("");
        setBusy(false);
        return;
      }
      setVerified(true);
    }
    await save(pending);
  };

  const field = (name: ConnectField) => ({
    id: `connect-${name}`,
    name,
    value: values[name],
    "aria-required": true,
    "aria-invalid": Boolean(errors[name]),
    "aria-describedby": errors[name] ? `connect-${name}-error` : undefined,
    // 16px on phones: iOS Safari zooms the page when a smaller field is focused.
    className: "text-base sm:text-sm",
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      const { value } = e.target;
      setValues((prev) => ({ ...prev, [name]: value }));
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    },
  });

  const fieldError = (name: ConnectField) =>
    errors[name] && (
      <p id={`connect-${name}-error`} className="mt-1 text-xs text-red-600">
        {errors[name]}
      </p>
    );

  if (step === "done") {
    return (
      <div role="status" className="py-6 text-center">
        <CheckCircle className="mx-auto mb-4 h-12 w-12 text-accent-green" />
        <h2 className="mb-2 text-xl font-semibold text-gray-900">Thank you</h2>
        <p className="text-gray-600">We have received your details.</p>
      </div>
    );
  }

  if (step === "otp" && pending) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitOtp(otp);
        }}
        className="text-center font-sans"
      >
        <h2 className="text-xl font-semibold text-gray-900">Verify your number</h2>
        <p className="mb-6 mt-1 text-sm text-gray-600">
          Enter the 6-digit OTP sent by SMS to{" "}
          <span className="whitespace-nowrap font-medium text-gray-900">{maskPhone(pending.phone)}</span>
        </p>

        <OtpInput
          value={otp}
          onChange={(code) => {
            setOtp(code);
            if (code.length === 6) void submitOtp(code);
          }}
          disabled={busy || verified}
          error={Boolean(formError) && !verified}
        />

        {formError && <p role="alert" className="mt-3 text-sm text-red-600">{formError}</p>}

        <Button type="submit" className="mt-6 w-full" disabled={busy || (!verified && otp.length !== 6)}>
          {busy ? "Please wait…" : verified ? "Try again" : "Verify & continue"}
        </Button>

        <div className="mt-4 flex items-center justify-between text-sm">
          <button
            type="button"
            onClick={() => void requestOtp(pending)}
            disabled={busy || verified || resendIn > 0}
            className="py-2 font-medium text-brand-600 hover:text-brand-700 disabled:cursor-not-allowed disabled:text-gray-400"
          >
            {resendIn > 0 ? `Resend in ${resendIn}s` : "Resend OTP"}
          </button>
          <button
            type="button"
            onClick={() => {
              setFormError("");
              setStep("details");
            }}
            disabled={busy}
            className="py-2 text-gray-600 underline hover:text-gray-800 disabled:cursor-not-allowed"
          >
            Change details
          </button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={handleDetails} noValidate className="space-y-5 font-sans">
      <div>
        <label htmlFor="connect-name" className={labelClass}>Name *</label>
        <Input {...field("name")} type="text" autoComplete="name" maxLength={NAME_MAX} placeholder="Your full name" />
        {fieldError("name")}
      </div>
      <div>
        <label htmlFor="connect-phone" className={labelClass}>Mobile number *</label>
        <Input {...field("phone")} type="tel" autoComplete="tel" maxLength={20} placeholder="10-digit mobile number" />
        {fieldError("phone")}
      </div>
      <div>
        <label htmlFor="connect-city" className={labelClass}>City *</label>
        <Input {...field("city")} type="text" autoComplete="address-level2" maxLength={CITY_MAX} placeholder="Your city" />
        {fieldError("city")}
      </div>
      <div>
        <label htmlFor="connect-state" className={labelClass}>State *</label>
        <select
          {...field("state")}
          autoComplete="address-level1"
          className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-base text-gray-900 transition-colors focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 sm:text-sm"
        >
          <option value="">Select your state</option>
          {ALL_STATES.map((state) => (
            <option key={state} value={state}>{state}</option>
          ))}
        </select>
        {fieldError("state")}
      </div>
      <div>
        <label htmlFor="connect-pincode" className={labelClass}>PIN code *</label>
        <Input {...field("pincode")} type="text" inputMode="numeric" autoComplete="postal-code" maxLength={6} placeholder="6-digit PIN code" />
        {fieldError("pincode")}
      </div>

      {formError && <p role="alert" className="text-sm text-red-600">{formError}</p>}

      <Button type="submit" className="w-full" disabled={busy}>
        {busy ? "Please wait…" : "Get OTP"}
      </Button>
      <p className="text-xs leading-relaxed text-gray-500">
        By submitting, you agree that iTarang may store these details and contact you about your enquiry.
      </p>
    </form>
  );
}
