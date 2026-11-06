"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
// TODO(auth): re-import useEffect when the guard is wired back: import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { PasswordField } from "@/components/ui/field";
import { useChangePassword } from "@/hooks/use-change-password";
import { ApiError } from "@/lib/api";
import { type SetPasswordValues, setPasswordSchema } from "@/lib/schemas/auth";
import { useSession } from "@/stores/auth";

export function SetPasswordForm() {
  const router = useRouter();
  const { ready, session } = useSession();
  const change = useChangePassword();

  // TODO(auth): wire this back before shipping. Only someone who has just signed in can set a password:
  //   useEffect(() => { if (ready && !session) router.replace("/sign-in"); }, [ready, session, router]);
  void ready; void session;

  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm<SetPasswordValues>({
    resolver: zodResolver(setPasswordSchema),
    mode: "onTouched",
    defaultValues: { current: "", next: "", confirm: "" },
  });

  const next = useWatch({ control, name: "next" });
  const confirm = useWatch({ control, name: "confirm" });
  const matches = confirm.length > 0 && next === confirm;
  // Show the mismatch as soon as the confirm box is as long as the new password.
  const liveMismatch =
    !errors.confirm && confirm.length > 0 && confirm.length >= next.length && next !== confirm
      ? "The two new passwords do not match."
      : undefined;

  const onSubmit = handleSubmit((v) =>
    change.mutate(v, {
      onSuccess: (r) => router.replace(r.token ? "/overview" : "/sign-in"),
      onError: (err) => {
        if (err instanceof ApiError && err.status === 401 && session) {
          // The API answers 401 for a wrong current password.
          setError("current", { type: "server", message: "That temporary password is not correct." });
        } else if (err instanceof ApiError && err.status === 400) {
          setError("next", { type: "server", message: capitalise(err.message.replace(/^invalid user: /, "")) });
        } else if (err instanceof ApiError && err.status === 429) {
          setError("confirm", { type: "server", message: "Too many attempts. Wait a minute and try again." });
        } else {
          setError("confirm", {
            type: "server",
            message: err instanceof ApiError && err.status === 0 ? err.message : "Something went wrong on our side. Please try again.",
          });
        }
      },
    }),
  );

  if (!ready || !session) return null;

  return (
    <AuthShell
      heroTitle="One more step before you start."
      heroBody="You signed in with a temporary password. Choose your own so that only you know it."
    >
      <p className="text-base font-light text-body">Almost there</p>
      <h1 className="text-[28px] font-bold leading-tight tracking-tight text-dark">Set your password</h1>
      <p className="mt-3 text-base font-light leading-relaxed text-body">You can continue once this is done.</p>

      <form onSubmit={onSubmit} noValidate className="mt-8 space-y-6">
        <PasswordField
          label="Temporary Password"
          autoComplete="current-password"
          placeholder="Enter the temporary password"
          error={errors.current?.message}
          {...register("current")}
        />
        <PasswordField
          label="New Password"
          autoComplete="new-password"
          placeholder="At least 12 characters"
          error={errors.next?.message}
          {...register("next")}
        />
        <PasswordField
          label="Confirm New Password"
          autoComplete="new-password"
          placeholder="Type the new password again"
          error={errors.confirm?.message ?? liveMismatch}
          success={matches ? "Passwords are a match" : undefined}
          {...register("confirm")}
        />
        <Button type="submit" loading={change.isPending}>
          Save password and continue
        </Button>
      </form>

      <p className="mt-8 text-base text-body">
        Your new password must be different from the temporary one.
      </p>
    </AuthShell>
  );
}

function capitalise(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
