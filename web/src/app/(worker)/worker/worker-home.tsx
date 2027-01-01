"use client";

import { Money } from "@/components/ui/money";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, InlineError, Skeleton } from "@/components/ui/card";
import { FieldError, MoneyField, SelectField, Switch, TextField } from "@/components/ui/field";
import { EmptyState, PageHeader } from "@/components/ui/page";
import { Tabs } from "@/components/ui/tabs";
import {
  useAddBill,
  useAdvances,
  useBills,
  useBillTiming,
  useD2CAuthorizeDebit,
  useD2CCompleteLink,
  useD2CInitiateLink,
  useD2CRevokeDebitMandate,
  useD2CRevokeLink,
  useMyTimeEntries,
  usePayslips,
  useProtectPayday,
  useRemoveBill,
  useRequestAdvance,
  useSaveSavings,
  useSavings,
  useSubmitTime,
  useWages,
} from "@/hooks/worker";
import { ApiError } from "@/lib/api";
import { periodLabel } from "@/lib/format";
import { formatNaira, parseNairaToKobo } from "@/lib/money";
import type { Wellbeing } from "@/lib/types";
import { useToasts } from "@/stores/toast";

type Tab = "pay" | "payslips" | "time" | "plan";

export function WorkerHome() {
  const [tab, setTab] = useState<Tab>("pay");
  return (
    <div>
      <PageHeader eyebrow="Your money" title="My pay" subtitle="Collect money you have already worked for — ₦0 fee, zero interest, never a loan." />
      <div className="mt-5">
        <Tabs label="Sections" value={tab} onChange={setTab} tabs={[{ id: "pay", label: "Collect early pay" }, { id: "payslips", label: "Salary receipts" }, { id: "time", label: "Daily hours" }, { id: "plan", label: "Savings & bills" }]} />
      </div>
      <div className="mt-5 space-y-4">
        {tab === "pay" && <Pay />}
        {tab === "payslips" && <Payslips />}
        {tab === "time" && <Time />}
        {tab === "plan" && <Plan />}
      </div>
    </div>
  );
}

const money = (n: number) => <Money count kobo={n} />;
const wellbeingOf = (b: unknown): Wellbeing | undefined => (b && typeof b === "object" ? ((b as { wellbeing?: Wellbeing }).wellbeing) : undefined);

function Pay() {
  const wages = useWages();
  const advances = useAdvances();
  const request = useRequestAdvance();
  const toast = useToasts((s) => s.push);
  const [declined, setDeclined] = useState<{ reason: string; wellbeing?: Wellbeing } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const schema = z.object({ amount: z.string().refine((v) => (parseNairaToKobo(v) ?? 0) > 0, "Enter an amount like 20,000"), reason: z.string().trim().max(200) });
  const { register, handleSubmit, reset, formState: { errors } } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { amount: "", reason: "" } });

  if (wages.isPending) return <Skeleton className="h-48 w-full" />;
  if (wages.isError || !wages.data) return <InlineError message="We couldn't load your pay." onRetry={() => void wages.refetch()} />;
  const w = wages.data;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <Tile label={`Worked for so far (${periodLabel(w.period)})`} value={money(w.earned_to_date)} />
        <Tile label="Ready to collect now (₦0 fee)" value={money(w.max_advance)} />
        <Tile label="Already collected (comes off payday)" value={money(w.outstanding)} />
      </div>

      <Card title="Collect part of your pay early">
        <p className="-mt-2 mb-4 text-sm text-body">This is NOT a loan — it is money you already worked for. You pay <strong>₦0 fee</strong>, and it simply comes off your next salary. ({w.draws_this_month} of {w.max_draws} times used this month · minimum {formatNaira(w.minimum_draw)}).</p>
        <form
          noValidate
          className="space-y-4"
          onSubmit={handleSubmit((v) => {
            setError(null);
            setDeclined(null);
            request.mutate(
              { amount: parseNairaToKobo(v.amount) ?? 0, reason: v.reason },
              {
                onSuccess: () => { reset(); toast("Your advance is on its way"); },
                onError: (e) => {
                  if (e instanceof ApiError && e.status === 422) {
                    const b = e.body as { decline_reason?: string } | undefined;
                    setDeclined({ reason: (b?.decline_reason ?? "not available right now").replace(/_/g, " "), wellbeing: wellbeingOf(e.body) });
                  } else setError(e instanceof ApiError ? e.message : "Something went wrong. Nothing was taken.");
                },
              },
            );
          })}
        >
          <MoneyField label="Amount (₦)" placeholder="20,000" error={errors.amount?.message} {...register("amount")} />
          <TextField label="What is it for? (optional)" {...register("reason")} />
          <FieldError message={error ?? undefined} />
          {declined && (
            <div role="alert" className="space-y-2 rounded-lg bg-brand-soft/60 p-4 text-sm text-ink">
              <p className="font-bold">We could not give you that advance: {declined.reason}.</p>
              {declined.wellbeing && (
                <p className="text-body">
                  {declined.wellbeing.message ?? "If money is tight, you are not alone and there is help."}
                  {declined.wellbeing.counselling_resource ? ` You can talk to ${declined.wellbeing.counselling_resource}.` : ""}
                </p>
              )}
            </div>
          )}
          <Button type="submit" loading={request.isPending} disabled={w.max_advance <= 0}>Take advance</Button>
        </form>
      </Card>

      <Card title="Your advances">
        {advances.isPending ? <Skeleton className="h-16 w-full" /> : (advances.data?.data.length ?? 0) === 0 ? (
          <EmptyState title="No advances yet" body="When you take one it will show here, and how much has been taken off your pay." />
        ) : (
          <ul className="divide-y divide-line/60">
            {advances.data!.data.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span>
                  <span className="block font-semibold text-ink">{formatNaira(a.amount_kobo)}</span>
                  <span className="block text-body">{new Date(a.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}{a.recovered_kobo ? ` · ${formatNaira(a.recovered_kobo)} taken off pay so far` : ""}</span>
                </span>
                <Badge tone={a.status === "settled" ? "success" : a.status === "declined" || a.status === "written_off" ? "danger" : "neutral"}>{a.status.replace("_", " ")}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

function Tile({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="lift rounded-2xl border border-line/70 bg-white p-5 shadow-sm">
      <p className="text-sm font-semibold text-body">{label}</p>
      <p className="mt-2 text-2xl font-bold text-ink">{value}</p>
    </div>
  );
}

function Payslips() {
  const { data, isPending, isError, refetch } = usePayslips();
  if (isPending) return <Skeleton className="h-40 w-full" />;
  if (isError || !data) return <InlineError message="We couldn't load your payslips." onRetry={() => void refetch()} />;
  if (data.data.length === 0) return <Card><EmptyState title="No payslips yet" body="Your payslip appears here as soon as you are paid." /></Card>;
  return (
    <>
      {data.data.map((p) => (
        <Card key={p.id}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-lg font-bold text-ink">{periodLabel(p.period)}</p>
              <p className="text-sm text-body">{p.paid_at ? `Paid ${new Date(p.paid_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}` : "On its way"}</p>
            </div>
            <Badge tone={p.state === "paid" ? "success" : "neutral"}>{p.state}</Badge>
          </div>
          <p className="figure mt-3 text-3xl font-bold text-dark"><Money kobo={p.net} /></p>
          {p.breakdown_available && (
            <dl className="mt-3 space-y-1 border-t border-line pt-3 text-sm">
              {p.gross != null && <Line k="Gross pay" v={formatNaira(p.gross)} />}
              {!!p.advances_deducted && <Line k="Advances taken off" v={`− ${formatNaira(p.advances_deducted)}`} />}
              {!!p.savings && <Line k="Saved for you" v={`− ${formatNaira(p.savings)}`} />}
              <Line k="You received" v={formatNaira(p.net)} bold />
            </dl>
          )}
        </Card>
      ))}
    </>
  );
}

function Line({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return <div className={`flex justify-between ${bold ? "font-bold text-ink" : "text-body"}`}><dt>{k}</dt><dd>{v}</dd></div>;
}

const SHIFTS = [{ value: "regular", label: "Regular" }, { value: "night", label: "Night" }, { value: "weekend", label: "Weekend" }, { value: "holiday", label: "Public holiday" }];

function Time() {
  const entries = useMyTimeEntries();
  const submit = useSubmitTime();
  const toast = useToasts((s) => s.push);
  const [error, setError] = useState<string | null>(null);
  const schema = z.object({
    work_date: z.string().min(1, "Choose the day you worked").refine((d) => d <= new Date().toISOString().slice(0, 10), "You cannot log a day that has not happened"),
    hours: z.coerce.number({ message: "Enter the hours" }).gt(0, "More than 0").max(24, "At most 24 hours in a day"),
    shift_type: z.string().min(1),
    note: z.string().max(200).optional(),
  });
  const { register, handleSubmit, reset, formState: { errors } } = useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { work_date: "", hours: "" as unknown as number, shift_type: "regular", note: "" } });
  return (
    <>
      <Card title="Log hours">
        <form noValidate className="space-y-4" onSubmit={handleSubmit((v) => {
          setError(null);
          submit.mutate({ work_date: v.work_date, minutes_worked: Math.round(v.hours * 60), shift_type: v.shift_type, note: v.note ?? "" }, { onSuccess: () => { reset(); toast("Sent for approval"); }, onError: (e) => setError(e instanceof ApiError ? e.message : "Could not save") });
        })}>
          <div className="grid gap-4 sm:grid-cols-3">
            <TextField label="Day worked" type="date" error={errors.work_date?.message} {...register("work_date")} />
            <TextField label="Hours" inputMode="decimal" placeholder="8" error={errors.hours?.message} {...register("hours")} />
            <SelectField label="Shift" options={SHIFTS} placeholder="Choose" {...register("shift_type")} />
          </div>
          <TextField label="Note (optional)" {...register("note")} />
          <FieldError message={error ?? undefined} />
          <Button type="submit" loading={submit.isPending}>Send for approval</Button>
        </form>
      </Card>
      <Card title="My timesheets">
        {entries.isPending ? <Skeleton className="h-16 w-full" /> : (entries.data?.data.length ?? 0) === 0 ? <EmptyState title="Nothing logged yet" body="Hourly staff log their hours here. Your employer approves them before payday." /> : (
          <ul className="divide-y divide-line/60">
            {entries.data!.data.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span><span className="block font-semibold text-ink">{new Date(e.work_date).toLocaleDateString("en-GB", { day: "numeric", month: "short" })} · {(e.minutes_worked / 60).toFixed(1)} h</span>{e.status === "rejected" && e.rejection_reason && <span className="block text-danger">{e.rejection_reason}</span>}</span>
                <Badge tone={e.status === "approved" ? "success" : e.status === "rejected" ? "danger" : "warning"}>{e.status}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

function Plan() {
  const savings = useSavings();
  const save = useSaveSavings();
  const bills = useBills();
  const timing = useBillTiming();
  const add = useAddBill();
  const remove = useRemoveBill();
  const toast = useToasts((s) => s.push);
  const [billErr, setBillErr] = useState<string | null>(null);
  const pref = savings.data?.preference;
  const billSchema = z.object({ name: z.string().trim().min(2, "Name the bill"), amount: z.string().refine((v) => (parseNairaToKobo(v) ?? 0) > 0, "Enter an amount"), due_day: z.coerce.number({ message: "Day of month" }).int().min(1, "1 to 31").max(31, "1 to 31") });
  const { register, handleSubmit, reset, formState: { errors } } = useForm<z.input<typeof billSchema>, unknown, z.output<typeof billSchema>>({ resolver: zodResolver(billSchema), defaultValues: { name: "", amount: "", due_day: "" as unknown as number } });
  return (
    <>
      <Card title="Save a little each payday">
        <p className="-mt-2 mb-4 text-sm text-body">Set aside a part of your pay before it reaches you. You can change or stop it any time.</p>
        {savings.isPending ? <Skeleton className="h-12 w-full" /> : (
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-ink">{pref?.enabled ? `Saving ${pref.mode === "fixed_percent" ? `${pref.amount}% of each pay` : "the change from each pay"}` : "Savings are off"}</p>
            <Switch label="Save a little each payday" checked={!!pref?.enabled} disabled={save.isPending} onChange={(on) => save.mutate({ enabled: on, mode: pref?.mode ?? "fixed_percent", amount: pref?.amount || 5 }, { onSuccess: () => toast(on ? "Savings on (5% of each pay)" : "Savings off"), onError: (e) => toast(e instanceof ApiError ? e.message : "Could not save", "error") })} />
          </div>
        )}
      </Card>

      {timing.data && timing.data.bills.length > 0 && (
        <Card title="Payday bill-timing assistant">
          <p className="-mt-2 mb-3 text-sm text-body">
            Next payday:{" "}
            <strong>
              {new Date(timing.data.next_payday).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
            </strong>
            . Bills due before payday total <strong>{formatNaira(timing.data.total_due_before_payday)}</strong> (your ₦0-fee earned pay today can cover{" "}
            <strong>{formatNaira(timing.data.total_coverable)}</strong>).
          </p>
          <ul className="divide-y divide-line/60 text-sm">
            {timing.data.bills.map((entry) => (
              <li key={entry.bill.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-2.5">
                <div>
                  <span className="font-semibold text-ink">{entry.bill.name}</span>{" "}
                  <span className="text-body">· {formatNaira(entry.bill.amount_kobo)}</span>
                  <span className="block text-xs text-muted">
                    Due {new Date(entry.due_date).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                  </span>
                </div>
                {entry.mismatched ? (
                  <Badge tone={entry.coverable ? "success" : "warning"}>
                    {entry.coverable ? "Before payday · coverable free" : "Before payday · larger than earned"}
                  </Badge>
                ) : (
                  <Badge tone="neutral">After payday</Badge>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card title="Bills to plan around">
        <p className="-mt-2 mb-4 text-sm text-body">Tell us your regular bills and we will help you time any advance so you are not caught short.</p>
        {(bills.data?.data ?? []).map((b) => (
          <div key={b.id} className="flex items-center justify-between gap-3 border-b border-line/60 py-3 text-sm">
            <span><span className="font-semibold text-ink">{b.name}</span> · {formatNaira(b.amount_kobo)} on day {b.due_day}</span>
            <Button size="sm" block={false} variant="ghost" loading={remove.isPending && remove.variables === b.id} onClick={() => remove.mutate(b.id)}>Remove</Button>
          </div>
        ))}
        <form noValidate className="mt-4 grid gap-3 sm:grid-cols-[1fr_140px_100px_auto] sm:items-end" onSubmit={handleSubmit((v) => { setBillErr(null); add.mutate({ name: v.name, amount: parseNairaToKobo(v.amount) ?? 0, due_day: v.due_day }, { onSuccess: () => reset(), onError: (e) => setBillErr(e instanceof ApiError ? e.message : "Could not add") }); })}>
          <TextField label="Bill" placeholder="Rent" error={errors.name?.message} {...register("name")} />
          <MoneyField label="Amount (₦)" error={errors.amount?.message} {...register("amount")} />
          <TextField label="Due day" inputMode="numeric" error={errors.due_day?.message} {...register("due_day")} />
          <Button type="submit" block={false} loading={add.isPending}>Add</Button>
        </form>
        <FieldError message={billErr ?? undefined} />
      </Card>

      <ProtectedPaydayCard />
      <DirectBankLinkCard />
    </>
  );
}

function ProtectedPaydayCard() {
  const protect = useProtectPayday();
  const toast = useToasts((s) => s.push);
  const [floorNaira, setFloorNaira] = useState("");
  const [err, setErr] = useState<string | null>(null);

  return (
    <Card title="Minimum money to keep for payday">
      <p className="-mt-2 mb-4 text-sm text-body">
        Set an amount that early pay can never touch, so you always take at least this much home on payday.
      </p>
      <form
        noValidate
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          setErr(null);
          const kobo = parseNairaToKobo(floorNaira);
          if (kobo === null || kobo < 0) return setErr("Enter a valid Naira amount like 25,000");
          protect.mutate(
            { amount: kobo },
            {
              onSuccess: () => toast("Protected payday floor saved"),
              onError: (er) => setErr(er instanceof ApiError ? er.message : "Could not save floor"),
            },
          );
        }}
      >
        <div className="min-w-[200px] flex-1">
          <MoneyField
            label="Keep untouched for payday (₦)"
            placeholder="25,000"
            value={floorNaira}
            onChange={(e) => setFloorNaira(e.target.value)}
          />
        </div>
        <Button type="submit" block={false} loading={protect.isPending}>
          Save floor
        </Button>
      </form>
      <FieldError message={err ?? undefined} />
    </Card>
  );
}

function DirectBankLinkCard() {
  const initiate = useD2CInitiateLink();
  const complete = useD2CCompleteLink();
  const authorize = useD2CAuthorizeDebit();
  const revokeDebit = useD2CRevokeDebitMandate();
  const revokeLink = useD2CRevokeLink();
  const toast = useToasts((s) => s.push);

  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [linked, setLinked] = useState(false);
  const [debitAuthorized, setDebitAuthorized] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const onErr = (e: unknown) => {
    if (e instanceof ApiError && e.status === 503) {
      setStatusMsg("Your pay is already connected through your employer — no separate bank link is needed.");
    } else {
      setStatusMsg(e instanceof ApiError ? e.message : "Action could not be completed right now.");
    }
  };

  return (
    <details className="card-surface rounded-xl border border-line bg-white p-6">
      <summary className="cursor-pointer text-base font-semibold text-dark">Advanced: connect your bank directly (only if your boss is not on haytcharr)</summary>
      <p className="mb-4 mt-3 text-sm text-body">
        If you signed up without an employer, connect your salary bank account here, or turn off permission any time.
      </p>

      <div className="flex flex-wrap gap-2">
        {!sessionToken && !linked && (
          <Button
            size="sm"
            block={false}
            variant="secondary"
            loading={initiate.isPending}
            onClick={() => {
              setStatusMsg(null);
              initiate.mutate(undefined, {
                onSuccess: (r) => {
                  setSessionToken(r.session_token);
                  toast("Bank session ready — confirm link below");
                },
                onError: onErr,
              });
            }}
          >
            Connect bank account
          </Button>
        )}

        {sessionToken && !linked && (
          <Button
            size="sm"
            block={false}
            loading={complete.isPending}
            onClick={() => {
              setStatusMsg(null);
              complete.mutate(
                { callback_token: sessionToken, consent: true },
                {
                  onSuccess: () => {
                    setLinked(true);
                    toast("Bank account linked");
                  },
                  onError: onErr,
                },
              );
            }}
          >
            Confirm read access
          </Button>
        )}

        {linked && !debitAuthorized && (
          <Button
            size="sm"
            block={false}
            loading={authorize.isPending}
            onClick={() => {
              setStatusMsg(null);
              authorize.mutate(
                { consent: true },
                {
                  onSuccess: () => {
                    setDebitAuthorized(true);
                    toast("Payday repayment authorized");
                  },
                  onError: onErr,
                },
              );
            }}
          >
            Allow payday repayment
          </Button>
        )}

        {debitAuthorized && (
          <Button
            size="sm"
            block={false}
            variant="secondary"
            loading={revokeDebit.isPending}
            onClick={() => {
              setStatusMsg(null);
              revokeDebit.mutate(undefined, {
                onSuccess: () => {
                  setDebitAuthorized(false);
                  toast("Repayment debit permission turned off");
                },
                onError: onErr,
              });
            }}
          >
            Stop debit permission
          </Button>
        )}

        <Button
          size="sm"
          block={false}
          variant="ghost"
          loading={revokeLink.isPending}
          onClick={() => {
            setStatusMsg(null);
            revokeLink.mutate(undefined, {
              onSuccess: () => {
                setLinked(false);
                setDebitAuthorized(false);
                setSessionToken(null);
                toast("Bank account unlinked");
              },
              onError: onErr,
            });
          }}
        >
          Unlink bank
        </Button>
      </div>

      {statusMsg && <p className="mt-3 rounded-lg bg-surface p-3 text-xs text-body">{statusMsg}</p>}
    </details>
  );
}
