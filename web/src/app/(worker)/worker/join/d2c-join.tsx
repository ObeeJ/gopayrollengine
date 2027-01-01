"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AUTH_TITLE, AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { FieldError, SelectField, TextField } from "@/components/ui/field";
import { Words } from "@/components/ui/motion";
import { useD2CSignup } from "@/hooks/worker";
import { ApiError } from "@/lib/api";
import { BANKS } from "@/lib/banks";
import { normalizeNgPhone } from "@/lib/format";
import { useAuth } from "@/stores/auth";

export function D2CJoin() {
  const router = useRouter();
  const signIn = useAuth((s) => s.signIn);
  const signup = useD2CSignup();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [bankCode, setBankCode] = useState("058");
  const [accountNumber, setAccountNumber] = useState("");
  const [bvn, setBvn] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <AuthShell scene="worker" who="worker">
      <Words as="h1" className={AUTH_TITLE} text="Join by yourself" />
      <p className="mt-2 text-sm leading-relaxed text-body">
        Already added by your employer?{" "}
        <Link href="/worker/sign-in" className="font-semibold text-brand hover:underline">
          Sign in with your phone number
        </Link>
      </p>

      <form
        noValidate
        className="mt-6 space-y-4"
        onSubmit={(ev) => {
          ev.preventDefault();
          setError(null);
          const e164 = normalizeNgPhone(phone);
          if (name.trim().length < 2) return setError("Enter your full name");
          if (!email.includes("@")) return setError("Enter a valid email address");
          if (!e164) return setError("Use a Nigerian phone number like 08123678973");
          if (!/^\d{10}$/.test(accountNumber)) return setError("Account number must be 10 digits");
          if (!/^\d{11}$/.test(bvn)) return setError("BVN must be 11 digits");
          if (!accepted) return setError("Please tick the box to confirm repayment from your bank account on payday");

          signup.mutate(
            {
              name: name.trim(),
              email: email.trim(),
              phone: e164,
              bank_code: bankCode,
              account_number: accountNumber,
              bvn,
              accepted_disclosure: true,
            },
            {
              onSuccess: (r) => {
                signIn({
                  token: r.token,
                  orgId: r.org_id,
                  userId: r.employee_id,
                  role: "worker",
                  mustChangePassword: false,
                });
                router.replace("/worker");
              },
              onError: (err) => {
                if (err instanceof ApiError && err.status === 503) {
                  setError(
                    "Direct worker accounts without an employer are opening soon! For now, ask your boss to add your shop for free.",
                  );
                } else {
                  setError(err instanceof ApiError ? err.message : "Could not create your account. Please try again.");
                }
              },
            },
          );
        }}
      >
        <TextField label="Full name" placeholder="Chinedu Okafor" value={name} onChange={(e) => setName(e.target.value)} />
        <TextField label="Email address" type="email" placeholder="chinedu@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <TextField label="Phone number" type="tel" placeholder="08123678973" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectField
            label="Salary bank"
            value={bankCode}
            onChange={(e) => setBankCode(e.target.value)}
            options={[...BANKS]}
          />
          <TextField
            label="Account number (10 digits)"
            inputMode="numeric"
            placeholder="0123456789"
            value={accountNumber}
            onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, "").slice(0, 10))}
          />
        </div>
        <TextField
          label="BVN (11 digits)"
          inputMode="numeric"
          placeholder="22233344455"
          value={bvn}
          onChange={(e) => setBvn(e.target.value.replace(/\D/g, "").slice(0, 11))}
        />

        <p className="text-sm text-body">
          We use your BVN once, to check it is really you. We do not keep the number.{" "}
          <Link href="/privacy" className="font-semibold text-brand-dark hover:underline">How we use your details</Link>
        </p>

        <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-line bg-surface p-3 text-sm text-body">
          <input
            type="checkbox"
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-brand"
          />
          <span>
            I understand that any early pay I collect as a direct worker is repaid from my linked bank account on my next payday.
          </span>
        </label>

        <FieldError message={error ?? undefined} />
        <Button type="submit" loading={signup.isPending}>
          Create worker account
        </Button>
      </form>
    </AuthShell>
  );
}
