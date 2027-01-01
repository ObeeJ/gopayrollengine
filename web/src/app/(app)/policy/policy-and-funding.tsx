"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { Locked } from "@/components/app/locked";
import { LegalShieldCard } from "@/components/app/legal-shield-card";
import { NoPermissionModal, useCanEdit } from "@/components/staff/permission";
import { Button } from "@/components/ui/button";
import { Card, InlineError, Skeleton } from "@/components/ui/card";
import { FieldError, MoneyField, Switch, TextField } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page";
import { useFunding, usePayrollPolicy, usePolicy, useProvisionFunding, useSavePayrollPolicy, useSavePolicy } from "@/hooks/queries";
import { ApiError } from "@/lib/api";
import { formatNaira, koboToNairaInput, parseNairaToKobo } from "@/lib/money";
import { type PolicyValues, policySchema } from "@/lib/schemas/settings";
import { useToasts } from "@/stores/toast";

const errText = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong on our side. Please try again.");

export function PolicyAndFunding() {
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Rules & Wallet" subtitle="Keep your business safe, and see the bank account that pays your team." />
      <Locked title="Early pay, your wallet and your safety check" points={["Workers collect part of what they already earned, for ₦0", "A bank account in your business name, just for salaries", "A check that your settings follow the law"]}>
        <div className="space-y-6">
          <LegalShieldCard />
          <FundingAccount />
          <AdvancePolicy />
          <PayRules />
        </div>
      </Locked>
    </div>
  );
}

function AdvancePolicy() {
  const { data, isPending, isError, refetch } = usePolicy();
  const save = useSavePolicy();
  const canEdit = useCanEdit();
  const toast = useToasts((s) => s.push);
  const [denied, setDenied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { register, handleSubmit, control, reset, setValue, formState: { errors, isDirty } } = useForm<z.input<typeof policySchema>, unknown, PolicyValues>({
    resolver: zodResolver(policySchema),
    mode: "onTouched",
  });
  useEffect(() => {
    if (!data) return;
    reset({
      enabled: data.enabled,
      maxAccrualPct: data.max_accrual_pct,
      absoluteCap: koboToNairaInput(data.absolute_cap_kobo),
      minDraw: koboToNairaInput(data.min_draw_kobo),
      maxDraws: data.max_draws_per_period,
      coolingOffHours: data.cooling_off_hours,
      emergencyFloor: koboToNairaInput(data.emergency_floor_kobo),
      requireFunding: data.require_funding_coverage,
      counsellingName: data.counselling_resource_name ?? "",
    });
  }, [data, reset]);

  if (isPending) return <Card title="Earned-wage advances"><Skeleton className="h-48 w-full" /></Card>;
  if (isError) return <InlineError message="We couldn't load your advance policy." onRetry={() => void refetch()} />;

  return (
    <Card title="Early pay for your staff">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-line bg-surface p-3.5 text-xs">
        <div className="max-w-lg text-body">
          <p className="text-sm font-semibold text-dark">Recommended: use the safe settings</p>
          <p className="mt-0.5 text-sm">
            Staff can collect up to one-third of what they have earned (the legal limit), only from money in your wallet. You also get <strong>25% off</strong> our fee.
          </p>
        </div>
        <Button
          type="button"
          variant="secondary"
          block={false}
          size="sm"
          onClick={() => {
            setValue("maxAccrualPct", 33, { shouldDirty: true, shouldValidate: true });
            setValue("requireFunding", true, { shouldDirty: true, shouldValidate: true });
            toast("Safe settings applied — press Save below");
          }}
        >
          Apply safe preset
        </Button>
      </div>
      <form
        noValidate
        className="space-y-5"
        onSubmit={handleSubmit((v) => {
          if (!canEdit) return setDenied(true);
          setError(null);
          save.mutate(
            {
              enabled: v.enabled,
              max_accrual_pct: v.maxAccrualPct,
              absolute_cap_kobo: parseNairaToKobo(v.absoluteCap) ?? 0,
              min_draw_kobo: parseNairaToKobo(v.minDraw) ?? 0,
              max_draws_per_period: v.maxDraws,
              cooling_off_hours: v.coolingOffHours,
              emergency_floor_kobo: parseNairaToKobo(v.emergencyFloor) ?? 0,
              require_funding_coverage: v.requireFunding,
              counselling_resource_name: v.counsellingName,
            },
            { onSuccess: () => toast("Advance policy saved"), onError: (e) => setError(errText(e)) },
          );
        })}
      >
        <Controller control={control} name="enabled" render={({ field }) => (
          <div className="flex items-center justify-between gap-4 rounded-lg bg-brand-soft/60 p-4">
            <div>
              <p className="font-bold text-ink">Let staff collect part of their pay early</p>
              <p className="text-sm text-body">It is money they already earned. It comes off their next salary, and they pay ₦0.</p>
            </div>
            <Switch checked={field.value} onChange={field.onChange} label="Let staff take advances" />
          </div>
        )} />
        <Controller control={control} name="requireFunding" render={({ field }) => (
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-ink">Only allow early pay your wallet can cover</p>
              <p className="text-sm text-body">Keeps you safe, and gives you 25% off our fee.</p>
            </div>
            <Switch checked={field.value} onChange={field.onChange} label="Require funding coverage" />
          </div>
        )} />
        <details className="rounded-lg border border-line p-4" open={Object.keys(errors).length > 0}>
          <summary className="cursor-pointer text-sm font-semibold text-dark">Change advanced limits</summary>
          <div className="mt-4 space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Most of earned pay available (%)" inputMode="numeric" error={errors.maxAccrualPct?.message} {...register("maxAccrualPct")} />
          <MoneyField label="Cap per person (₦)" error={errors.absoluteCap?.message} {...register("absoluteCap")} />
          <MoneyField label="Smallest advance (₦)" error={errors.minDraw?.message} {...register("minDraw")} />
          <TextField label="Most advances per month" inputMode="numeric" error={errors.maxDraws?.message} {...register("maxDraws")} />
          <TextField label="Cooling-off between advances (hours)" inputMode="numeric" error={errors.coolingOffHours?.message} {...register("coolingOffHours")} />
          <MoneyField label="Emergency floor (₦)" error={errors.emergencyFloor?.message} {...register("emergencyFloor")} />
        </div>
        <p className="-mt-2 text-xs text-muted">The emergency floor is the amount anyone can still get in a real emergency, however much they have drawn. It can never be zero.</p>
        <TextField label="Financial counselling resource (shown to staff who are struggling)" placeholder="e.g. Your bank's money-advice line" error={errors.counsellingName?.message} {...register("counsellingName")} />
          </div>
        </details>
        <FieldError message={error ?? undefined} />
        <div className="flex justify-end border-t border-line pt-4">
          <Button type="submit" block={false} size="sm" loading={save.isPending} disabled={!isDirty}>Save advance policy</Button>
        </div>
      </form>
      <NoPermissionModal open={denied} onClose={() => setDenied(false)} action="change policy" />
    </Card>
  );
}

const payRulesSchema = z.object({
  otHours: z.coerce.number({ message: "Enter a number" }).min(1, "At least 1 hour").max(168, "At most 168"),
  ot: z.coerce.number({ message: "Enter a number" }).min(1, "At least 1×").max(5, "At most 5×"),
  night: z.coerce.number({ message: "Enter a number" }).min(1, "At least 1×").max(5, "At most 5×"),
  weekend: z.coerce.number({ message: "Enter a number" }).min(1, "At least 1×").max(5, "At most 5×"),
  holiday: z.coerce.number({ message: "Enter a number" }).min(1, "At least 1×").max(5, "At most 5×"),
});

function PayRules() {
  const { data, isPending, isError, refetch } = usePayrollPolicy();
  const save = useSavePayrollPolicy();
  const canEdit = useCanEdit();
  const toast = useToasts((s) => s.push);
  const [denied, setDenied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, reset, formState: { errors, isDirty } } = useForm<z.input<typeof payRulesSchema>, unknown, z.output<typeof payRulesSchema>>({ resolver: zodResolver(payRulesSchema), mode: "onTouched" });
  useEffect(() => {
    if (data)
      reset({
        otHours: data.overtime_threshold_minutes_per_week / 60,
        ot: data.overtime_multiplier_bps / 10000,
        night: data.night_shift_multiplier_bps / 10000,
        weekend: data.weekend_shift_multiplier_bps / 10000,
        holiday: data.holiday_shift_multiplier_bps / 10000,
      });
  }, [data, reset]);

  if (isPending) return <Card title="Hourly pay rules"><Skeleton className="h-32 w-full" /></Card>;
  if (isError) return <InlineError message="We couldn't load your pay rules." onRetry={() => void refetch()} />;

  return (
    <details className="card-surface rounded-xl border border-line bg-white p-6">
      <summary className="cursor-pointer text-base font-semibold text-dark">Have hourly workers? Set overtime and night pay</summary>
      <p className="mb-4 mt-3 text-sm text-body">How overtime and special shifts are paid for hourly staff. 1.5× means time and a half.</p>
      <form
        noValidate
        className="space-y-4"
        onSubmit={handleSubmit((v) => {
          if (!canEdit) return setDenied(true);
          setError(null);
          save.mutate(
            {
              overtime_threshold_minutes_per_week: Math.round(v.otHours * 60),
              overtime_multiplier_bps: Math.round(v.ot * 10000),
              night_shift_multiplier_bps: Math.round(v.night * 10000),
              weekend_shift_multiplier_bps: Math.round(v.weekend * 10000),
              holiday_shift_multiplier_bps: Math.round(v.holiday * 10000),
            },
            { onSuccess: () => toast("Pay rules saved"), onError: (e) => setError(errText(e)) },
          );
        })}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Overtime starts after (hours a week)" inputMode="decimal" error={errors.otHours?.message} {...register("otHours")} />
          <TextField label="Overtime rate (×)" inputMode="decimal" error={errors.ot?.message} {...register("ot")} />
          <TextField label="Night shift rate (×)" inputMode="decimal" error={errors.night?.message} {...register("night")} />
          <TextField label="Weekend shift rate (×)" inputMode="decimal" error={errors.weekend?.message} {...register("weekend")} />
          <TextField label="Public holiday rate (×)" inputMode="decimal" error={errors.holiday?.message} {...register("holiday")} />
        </div>
        <FieldError message={error ?? undefined} />
        <div className="flex justify-end border-t border-line pt-4">
          <Button type="submit" block={false} size="sm" loading={save.isPending} disabled={!isDirty}>Save pay rules</Button>
        </div>
      </form>
      <NoPermissionModal open={denied} onClose={() => setDenied(false)} action="change pay rules" />
    </details>
  );
}

function FundingAccount() {
  const { data, isPending, isError, refetch } = useFunding();
  const provision = useProvisionFunding();
  const canEdit = useCanEdit();
  const toast = useToasts((s) => s.push);
  const [denied, setDenied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors } } = useForm<{ email: string }>({
    resolver: zodResolver(z.object({ email: z.email("Enter a valid email address") })),
    defaultValues: { email: "" },
  });

  if (isPending) return <Card title="Funding account"><Skeleton className="h-24 w-full" /></Card>;
  if (isError) return <InlineError message="We couldn't load your funding account." onRetry={() => void refetch()} />;

  return (
    <Card title="Your salary wallet">
      {data.account ? (
        <>
          <p className="-mt-2 mb-4 text-sm text-body">Put money in this bank account to pay salaries and early pay. Anything you send here stays yours.</p>
          <dl className="divide-y divide-line/70 rounded-lg border border-line text-sm">
            <Row k="Account name" v={data.account.account_name} />
            <Row k="Bank" v={data.account.bank_name} />
            <Row k="Account number" v={data.account.account_number} />
            <Row k="Early pay taken so far" v={formatNaira(data.exposure.minor)} />
          </dl>
        </>
      ) : (
        <form
          noValidate
          className="space-y-4"
          onSubmit={handleSubmit((v) => {
            if (!canEdit) return setDenied(true);
            setError(null);
            provision.mutate({ contact_email: v.email }, { onSuccess: () => toast("Funding account created"), onError: (e) => setError(errText(e)) });
          })}
        >
          <p className="-mt-2 text-sm text-body">You do not have a salary wallet yet. Create one — it is a bank account just for paying your team.</p>
          <TextField label="Contact email for the account" type="email" error={errors.email?.message} {...register("email")} />
          <FieldError message={error ?? undefined} />
          <div className="flex justify-end border-t border-line pt-4">
            <Button type="submit" block={false} size="sm" loading={provision.isPending}>Create funding account</Button>
          </div>
        </form>
      )}
      <NoPermissionModal open={denied} onClose={() => setDenied(false)} action="create a funding account" />
    </Card>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-4 px-4 py-3">
      <dt className="text-body">{k}</dt>
      <dd className="text-right font-semibold text-ink">{v}</dd>
    </div>
  );
}
