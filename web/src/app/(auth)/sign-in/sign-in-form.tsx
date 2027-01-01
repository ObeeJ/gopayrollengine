"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Clock } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { AUTH_TITLE, AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { PasswordField, TextField } from "@/components/ui/field";
import { Words } from "@/components/ui/motion";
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
    <AuthShell scene="business" who="business">
      {sessionEnded && (
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 text-amber">
          <Clock size={20} aria-hidden="true" />
        </div>
      )}
      <Words as="h1" className={AUTH_TITLE} text={sessionEnded ? "Your session has ended" : "Welcome back"} />
      <p className="mt-3 text-base font-light leading-relaxed text-body">
        {sessionEnded ? "Sign in again to carry on." : "Sign in to pay your people."}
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
        New here? <Link href="/sign-up" className="font-semibold text-brand-dark underline">Set up my business</Link>
      </p>
      <p className="mt-3 text-base text-body">
        Forgot your password? Ask the person who added you to reset it.
      </p>
    </AuthShell>
  );
}
