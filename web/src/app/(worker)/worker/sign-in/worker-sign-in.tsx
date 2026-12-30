"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { FieldError, TextField } from "@/components/ui/field";
import { useRequestOtp, useWorkerLogin } from "@/hooks/worker";
import { ApiError } from "@/lib/api";
import { normalizeNgPhone } from "@/lib/format";
import { useAuth } from "@/stores/auth";

export function WorkerSignIn() {
  const router = useRouter();
  const signIn = useAuth((s) => s.signIn);
  const otp = useRequestOtp();
  const login = useWorkerLogin();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const e164 = normalizeNgPhone(phone);
  const fail = (e: unknown, fallback: string) =>
    setError(e instanceof ApiError ? (e.status === 429 ? "Too many tries. Wait a little, then try again." : e.status === 401 ? "That code is not right, or it has expired." : e.message) : fallback);

  return (
    <AuthShell heroTitle="Your pay, on your terms." heroBody="See what you have earned, take an advance when you need one, and read your payslips. You are never charged a fee.">
      <p className="text-base font-light text-body">Haytcharr for staff</p>
      <h1 className="text-[28px] font-bold leading-tight tracking-tight text-dark">Staff sign in</h1>
      <p className="mt-3 text-base font-light leading-relaxed text-body">{sent ? "Enter the code we sent to your phone." : "Use the phone number your employer has on file."}</p>
      <form
        noValidate
        className="mt-8 space-y-6"
        onSubmit={(ev) => {
          ev.preventDefault();
          setError(null);
          if (!e164) return setError("Use a Nigerian number like 08123678973");
          if (!sent) {
            otp.mutate(e164, { onSuccess: () => setSent(true), onError: (e) => fail(e, "We could not send a code. Try again.") });
          } else {
            if (!/^\d{4,8}$/.test(code)) return setError("Enter the code from the message");
            login.mutate(
              { phone: e164, otp: code },
              {
                onSuccess: (r) => {
                  signIn({ token: r.token, orgId: r.org_id ?? "", userId: r.employee_id ?? "", role: "worker", mustChangePassword: false });
                  router.replace("/worker");
                },
                onError: (e) => fail(e, "We could not sign you in. Try again."),
              },
            );
          }
        }}
      >
        <TextField label="Phone number" type="tel" autoComplete="tel" placeholder="08123678973" value={phone} disabled={sent} onChange={(e) => setPhone(e.target.value)} />
        {sent && <TextField label="Code" inputMode="numeric" autoComplete="one-time-code" placeholder="123456" value={code} onChange={(e) => setCode(e.target.value.trim())} data-autofocus />}
        <FieldError message={error ?? undefined} />
        <Button type="submit" loading={otp.isPending || login.isPending}>{sent ? "Sign in" : "Send me a code"}</Button>
        {sent && <Button variant="ghost" onClick={() => { setSent(false); setCode(""); setError(null); }}>Use a different number</Button>}
      </form>
      <p className="mt-8 text-sm text-body">For your safety we never say whether a number is registered.</p>
      <p className="mt-3 text-sm text-body">
        Does your boss not use haytcharr yet?{" "}
        <Link href="/worker/join" className="font-semibold text-brand hover:underline">
          Join directly as an individual worker
        </Link>
      </p>
    </AuthShell>
  );
}
