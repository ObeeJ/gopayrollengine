"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { AUTH_TITLE, AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { FieldError, PasswordField, TextField } from "@/components/ui/field";
import { Words } from "@/components/ui/motion";
import { useSignUp } from "@/hooks/use-sign-in";
import { ApiError } from "@/lib/api";
import { type SignUpValues, signUpSchema } from "@/lib/schemas/onboarding";

const LINK = "font-semibold text-brand-dark underline";

export function SignUpForm() {
  const router = useRouter();
  const signUp = useSignUp();
  const { register, handleSubmit, setError, formState: { errors } } = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { businessName: "", email: "", password: "" },
  });

  const onSubmit = handleSubmit((v) =>
    signUp.mutate(v, {
      onSuccess: () => router.replace("/onboarding"),
      onError: (err) => {
        const status = err instanceof ApiError ? err.status : -1;
        if (status === 409) return setError("email", { message: "This email already has an account. Sign in instead." }, { shouldFocus: true });
        setError("root", {
          message:
            status === 429 ? "Too many attempts. Wait a minute and try again."
            : status === 0 || status === 400 ? (err as ApiError).message
            : "Something went wrong on our side. Please try again.",
        });
      },
    }),
  );

  return (
    <AuthShell scene="business">
      <Words as="h1" className={AUTH_TITLE} text="Set up my business" />
      <p className="mt-3 text-base font-light leading-relaxed text-body">Three answers and you are in. No card needed.</p>

      <form onSubmit={onSubmit} noValidate className="mt-8 space-y-6">
        <TextField label="Business name" autoComplete="organization" placeholder="What your customers call you" error={errors.businessName?.message} {...register("businessName")} />
        <TextField label="Email" type="email" autoComplete="username" placeholder="Enter your email" error={errors.email?.message} {...register("email")} />
        <PasswordField label="Choose a password" autoComplete="new-password" placeholder="At least 12 characters" error={errors.password?.message} {...register("password")} />
        <div>
          <Button type="submit" loading={signUp.isPending}>Create my account</Button>
          <FieldError message={errors.root?.message} />
        </div>
      </form>

      <p className="mt-5 text-sm text-body">
        By creating an account you agree to our <Link href="/terms" className={LINK}>terms</Link> and <Link href="/privacy" className={LINK}>privacy policy</Link>.
      </p>
      <p className="mt-6 text-base text-body">
        Already have an account? <Link href="/sign-in" className={LINK}>Sign in</Link>
      </p>
    </AuthShell>
  );
}
