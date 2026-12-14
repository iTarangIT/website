"use client";

import { useEffect, useState } from "react";
import { CheckCircle } from "lucide-react";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Textarea from "@/components/ui/Textarea";
import { siteConfig } from "@/data/site";
import { EVENTS, trackEvent } from "@/lib/analytics";
import {
  ADDRESS_MAX,
  NAME_MAX,
  parseConnect,
  type ConnectData,
  type ConnectErrors,
  type ConnectField,
} from "@/lib/connect/submission";

const GENERIC_ERROR = "We couldn't save your details. Please try again.";
const labelClass = "block text-sm font-medium text-gray-700 mb-1";

export default function ConnectForm() {
  const [values, setValues] = useState<ConnectData>({ name: "", phone: "", address: "" });
  const [errors, setErrors] = useState<ConnectErrors>({});
  const [formError, setFormError] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");

  // Pressing Back from the destination can restore this page exactly as it was
  // left, with the button still disabled. Make it usable again.
  useEffect(() => {
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) setStatus("idle");
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === "sending") return;
    setFormError("");

    const result = parseConnect(values);
    setErrors(result.ok ? {} : result.errors);
    if (!result.ok) {
      const first = (["name", "phone", "address"] as const).find((f) => result.errors[f]);
      document.getElementById(`connect-${first}`)?.focus();
      return;
    }

    setStatus("sending");
    try {
      const res = await fetch("/api/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(result.data),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.success) {
        setErrors(body?.errors ?? {});
        setFormError(body?.error ?? GENERIC_ERROR);
        setStatus("idle");
        return;
      }
    } catch {
      setFormError(GENERIC_ERROR);
      setStatus("idle");
      return;
    }

    trackEvent(EVENTS.connectSubmit);
    if (siteConfig.connectRedirectUrl) {
      window.location.assign(siteConfig.connectRedirectUrl);
    } else {
      setStatus("done");
    }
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
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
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

  if (status === "done") {
    return (
      <div role="status" className="py-6 text-center">
        <CheckCircle className="mx-auto mb-4 h-12 w-12 text-accent-green" />
        <h2 className="mb-2 text-xl font-semibold text-gray-900">Thank you</h2>
        <p className="text-gray-600">We have received your details.</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5 font-sans">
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
        <label htmlFor="connect-address" className={labelClass}>Address *</label>
        <Textarea {...field("address")} autoComplete="street-address" rows={3} maxLength={ADDRESS_MAX} placeholder="House/shop no., area, city, PIN code" />
        {fieldError("address")}
      </div>

      {formError && <p role="alert" className="text-sm text-red-600">{formError}</p>}

      <Button type="submit" className="w-full" disabled={status === "sending"}>
        {status === "sending" ? "Please wait…" : "Submit"}
      </Button>
      <p className="text-xs leading-relaxed text-gray-500">
        By submitting, you agree that iTarang may store these details and contact you about your enquiry.
      </p>
    </form>
  );
}
