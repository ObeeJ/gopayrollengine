"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Clock } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { PasswordField, TextField } from "@/components/ui/field";
import { useSignIn } from "@/hooks/use-sign-in";
import { ApiError } from "@/lib/api";
import { safeNext } from "@/lib/safe-next";
import { type SignInValues, signInSchema } from "@/lib/schemas/auth";

function serverMessage(err: unknown) {
  if (err instanceof ApiError) {
    if (err.status === 401) return "Email or password is incorrect. Check both and try again.";
    if (err.status === 429) return "Too many attempts. Wait a minute and try again.";
    if (err.status === 0) return err.message;
  }
  return "Something went wrong on our side. Please try again.";
}

export function SignInForm() {
  const router = useRouter();
  const params = useSearchParams();
  const sessionEnded = params.get("reason") === "session-ended";
  const kept = params.get("kept"); // e.g. "Add staff": a draft the person typed
  const from = params.get("from");

  const signIn = useSignIn();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = handleSubmit((values) =>
    signIn.mutate(values, {
      onSuccess: (r) =>
        router.replace(r.must_change_password ? "/set-password" : safeNext(from)),
      onError: (err) => setError("password", { type: "server", message: serverMessage(err) }),
    }),
  );

  return (
    <AuthShell
      heroTitle="Pay your staff on time, and know exactly who has been paid."
      heroBody="Every salary ends in a clear state: paid, failed with a reason, or flagged for a person to check."
    >
      {sessionEnded && (
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 text-amber">
          <Clock size={20} aria-hidden="true" />
        </div>
      )}
      <p className="text-base font-light text-body">Welcome back</p>
      <h1 className="text-[28px] font-bold leading-tight tracking-tight text-dark">
        {sessionEnded ? "Your session has ended" : "Sign in"}
      </h1>
      <p className="mt-3 text-base font-light leading-relaxed text-body">
        {sessionEnded ? "Please enter your details." : "Use the email your company admin set up for you."}
      </p>

      {sessionEnded && kept && (
        <div
          role="status"
          className="mt-5 flex items-start gap-2 rounded-lg border border-brand-line bg-brand-soft p-3 text-sm text-body"
        >
          <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
          <p>
            What you typed on <strong>{kept}</strong> has been kept. We will take you back there
            after you sign in.
          </p>
        </div>
      )}

      <form onSubmit={onSubmit} noValidate className="mt-8 space-y-6">
        <TextField
          label="Email"
          type="email"
          autoComplete="username"
          placeholder="Enter your email"
          error={errors.email?.message}
          {...register("email")}
        />
        <PasswordField
          label="Password"
          autoComplete="current-password"
          placeholder="Enter your password"
          error={errors.password?.message}
          {...register("password")}
        />
        <Button type="submit" loading={signIn.isPending}>
          Sign in
        </Button>
      </form>

      <p className="mt-8 text-base text-body">
        Forgot your password? Ask your company admin to reset it. Self-service reset is coming
        later.
      </p>
    </AuthShell>
  );
}
