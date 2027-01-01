"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useSetupStep } from "@/components/app/locked";
import { AUTH_TITLE, AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { InlineError, Skeleton } from "@/components/ui/card";
import { FieldError, SelectField, TextField } from "@/components/ui/field";
import { Modal, ModalIcon } from "@/components/ui/modal";
import { Words } from "@/components/ui/motion";
import { type Onboarding as Status, useOnboarding, useSubmitOnboarding } from "@/hooks/onboarding";
import { ApiError } from "@/lib/api";
import { type OnboardingValues, onboardingSchema, REGISTRATION } from "@/lib/schemas/onboarding";
import { useSession } from "@/stores/auth";

const LOCKED = ["Adding staff and paying salaries", "Early pay for your workers", "Your salary wallet", "Cash forecast, tax sheet and safety check"];

export function Onboarding() {
  const router = useRouter();
  const { ready, session } = useSession();
  const { data, isPending, isError, refetch } = useOnboarding();
  const step = useSetupStep();
  const verified = data?.status === "verified";

  useEffect(() => {
    if (!ready) return;
    if (!session) router.replace("/sign-in?from=/onboarding");
    else if (session.role === "worker") router.replace("/worker");
    else if (session.mustChangePassword) router.replace("/set-password");
    else if (verified) router.replace("/overview");
  }, [ready, session, verified, router]);

  if (!ready || !session || verified) return null;
  const canFill = session.role === "admin" && data && data.status !== "pending";

  return (
    <AuthShell scene="business">
      {isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : isError ? (
        <InlineError message="We couldn't load your set-up." onRetry={() => void refetch()} />
      ) : canFill ? (
        <DetailsForm start={data} />
      ) : (
        <>
          <Words as="h1" className={AUTH_TITLE} text={step.title} />
          <p className="mt-4 text-base leading-relaxed text-body">{step.body}</p>
          <Button className="mt-8" onClick={() => router.push("/overview")}>Look around</Button>
        </>
      )}
    </AuthShell>
  );
}

function DetailsForm({ start }: { start: Status }) {
  const router = useRouter();
  const submit = useSubmitOnboarding();
  const [page, setPage] = useState<1 | 2>(1);
  const [skipping, setSkipping] = useState(false);
  const d = start.details;
  const { register, handleSubmit, trigger, setError, control, formState: { errors } } = useForm<OnboardingValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      legalName: d?.legal_name ?? start.business_name,
      registrationType: d?.registration_type ?? "",
      registrationNumber: d?.registration_number ?? "",
      address: d?.address ?? "",
      ownerName: d?.owner_name ?? "",
      ownerPhone: d?.owner_phone ?? "",
    },
  });
  const type = useWatch({ control, name: "registrationType" });

  const next = async () => {
    if (await trigger(["legalName", "registrationType", "registrationNumber", "address"], { shouldFocus: true })) setPage(2);
  };
  const send = handleSubmit((v) =>
    submit.mutate(v, {
      onError: (e) => setError("root", { message: e instanceof ApiError && e.status !== 500 ? e.message : "Something went wrong on our side. Please try again." }),
    }),
  );

  return (
    <>
      <p className="text-sm font-semibold text-brand-dark">Step {page} of 2</p>
      <Words key={page} as="h1" className={`mt-2 ${AUTH_TITLE}`} text={page === 1 ? "About your business" : "Who owns it?"} />
      <p className="mt-3 text-base font-light leading-relaxed text-body">
        {page === 1 ? "We check every business before any money moves." : "We may call this person to confirm."}
      </p>
      {start.status === "rejected" && (
        <p role="status" className="mt-5 break-words border-l-4 border-accent bg-white p-3 text-sm text-dark shadow-sm">
          <strong>Please correct this:</strong> {start.review_note}
        </p>
      )}

      <form
        noValidate
        className="mt-8 space-y-6"
        onSubmit={(e) => {
          if (page === 2) return void send(e);
          e.preventDefault();
          void next();
        }}
      >
        {page === 1 ? (
          <>
            <TextField label="Registered business name" autoComplete="organization" error={errors.legalName?.message} {...register("legalName")} />
            <SelectField label="How is it registered?" options={REGISTRATION} placeholder="Choose one" error={errors.registrationType?.message} {...register("registrationType")} />
            {type && type !== "not_registered" && (
              <TextField label="Registration number" autoComplete="off" placeholder="On your CAC certificate" error={errors.registrationNumber?.message} {...register("registrationNumber")} />
            )}
            <TextField label="Business address" autoComplete="street-address" error={errors.address?.message} {...register("address")} />
            <Button type="submit">Continue</Button>
          </>
        ) : (
          <>
            <TextField label="Owner's full name" autoComplete="name" error={errors.ownerName?.message} {...register("ownerName")} />
            <TextField label="Owner's phone number" type="tel" autoComplete="tel" placeholder="08123678973" error={errors.ownerPhone?.message} {...register("ownerPhone")} />
            <div>
              <div className="grid grid-cols-[auto_1fr] gap-3">
                <Button variant="secondary" onClick={() => setPage(1)}>Back</Button>
                <Button type="submit" loading={submit.isPending}>Send for checking</Button>
              </div>
              <FieldError message={errors.root?.message} />
            </div>
          </>
        )}
      </form>

      <Button variant="ghost" className="mt-4" onClick={() => setSkipping(true)}>Skip for now</Button>

      <Modal
        open={skipping}
        onClose={() => setSkipping(false)}
        icon={<ModalIcon tone="warning" />}
        title="You will still need to do this later"
        description="You can look around now. These stay locked until your business is verified:"
      >
        <ul className="space-y-2 rounded-lg bg-brand-soft p-4 text-sm font-semibold text-dark">
          {LOCKED.map((l) => <li key={l}>{l}</li>)}
        </ul>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <Button variant="secondary" onClick={() => router.push("/overview")}>Skip anyway</Button>
          <Button data-autofocus onClick={() => setSkipping(false)}>Finish it now</Button>
        </div>
      </Modal>
    </>
  );
}
