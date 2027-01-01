"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { NoPermissionModal, useCanEdit } from "@/components/staff/permission";
import { StaffForm } from "@/components/staff/staff-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, InlineError, Skeleton } from "@/components/ui/card";
import { FieldError, MoneyField, SelectField, TextField } from "@/components/ui/field";
import { Modal, ModalIcon } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page";
import { Tabs } from "@/components/ui/tabs";
import { useConsents, useEmployees, useHardshipGrants, useIssueGrant, useRecordConsent, useTerminateEmployee } from "@/hooks/queries";
import { ApiError } from "@/lib/api";
import { formatNaira, parseNairaToKobo } from "@/lib/money";
import { type GrantValues, TERMINATE_REASONS, type TerminateValues, grantSchema, terminateSchema } from "@/lib/schemas/staff";
import { useToasts } from "@/stores/toast";

type Tab = "details" | "grant";

const CONSENTS = [
  { type: "ewa_access", label: "Earned-wage advances terms" },
  { type: "ewa_deduction", label: "Payroll deduction of advances" },
] as const;

const msg = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong on our side. Please try again.");

export function StaffDetail() {
  const id = useSearchParams().get("id");
  const { data, isPending, isError, refetch } = useEmployees(1, 100);
  const [tab, setTab] = useState<Tab>("details");
  const employee = data?.data.find((e) => e.id === id);

  if (isPending)
    return (
      <div className="space-y-3">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full max-w-3xl" />
      </div>
    );
  if (isError) return <InlineError message="We couldn't load this person." onRetry={() => void refetch()} />;
  if (!employee)
    return (
      <div>
        <PageHeader title="Staff member not found" subtitle="They may have been removed, or the link is wrong." />
        <Link href="/staff" className="mt-4 inline-flex min-h-11 items-center gap-2 font-semibold text-brand hover:underline"><ArrowLeft size={16} /> Back to staff</Link>
      </div>
    );

  return (
    <div className="max-w-3xl">
      <Link href="/staff" className="mb-1 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand hover:underline"><ArrowLeft size={16} aria-hidden="true" /> Staff</Link>
      <PageHeader title={employee.name} actions={<Badge tone={employee.is_active ? "success" : "neutral"}>{employee.is_active ? "Active" : "Terminated"}</Badge>} />
      <div className="rise mt-5" style={{ "--d": "60ms" } as React.CSSProperties}>
        <Tabs label="Staff sections" value={tab} onChange={setTab} tabs={[{ id: "details", label: "Details" }, { id: "grant", label: "Hardship grant & Consent" }]} />
      </div>
      <div className="mt-5 space-y-6">
        {tab === "details" ? (
          <Card><StaffForm employee={employee} /></Card>
        ) : (
          <GrantAndConsent id={employee.id} name={employee.name} active={employee.is_active} />
        )}
      </div>
    </div>
  );
}

function GrantAndConsent({ id, name, active }: { id: string; name: string; active: boolean }) {
  const first = name.split(" ")[0];
  const canEdit = useCanEdit();
  const router = useRouter();
  const toast = useToasts((s) => s.push);
  const [denied, setDenied] = useState<string | null>(null);
  const [review, setReview] = useState<GrantValues | null>(null);
  const [grantError, setGrantError] = useState<string | null>(null);
  // Same key for every click on THIS grant until it succeeds (no double payout on a retry).
  const [grantKey, setGrantKey] = useState<string | null>(null);
  const [consentOpen, setConsentOpen] = useState(false);
  const [terminateOpen, setTerminateOpen] = useState(false);
  const [terminated, setTerminated] = useState(false);

  const grant = useIssueGrant(id);
  const grantsHistory = useHardshipGrants(id);
  const consents = useConsents(id);
  const record = useRecordConsent(id);
  const terminate = useTerminateEmployee(id);

  const gf = useForm<GrantValues>({ resolver: zodResolver(grantSchema), mode: "onTouched", defaultValues: { amount: "", reason: "" } });
  const tf = useForm<TerminateValues>({ resolver: zodResolver(terminateSchema), defaultValues: { reason: "", note: "" } });
  const consentType = useForm<{ type: string }>({ defaultValues: { type: CONSENTS[0].type } });

  const startReview = (v: GrantValues) => {
    if (!canEdit) return setDenied("issue a hardship grant");
    setGrantKey(crypto.randomUUID());
    setReview(v);
  };

  const recorded = (type: string) => {
    const last = consents.data?.filter((c) => c.consent_type === type).at(-1);
    return last?.granted ? last : undefined;
  };

  return (
    <>
      <Card title="Hardship Grant">
        <p className="-mt-2 mb-4 text-sm text-body">Emergency gift to {first}, sent straight to their bank. It is NOT a loan and is never subtracted from their salary.</p>
        <form
          noValidate
          className="space-y-4"
          onSubmit={gf.handleSubmit(startReview)}
        >
          <MoneyField label="Amount (₦)" placeholder="0.00" error={gf.formState.errors.amount?.message} {...gf.register("amount")} />
          <TextField label="Reason" placeholder="Enter reason" error={gf.formState.errors.reason?.message} {...gf.register("reason")} />
          <div className="flex justify-end border-t border-line pt-4">
            <Button type="submit" block={false} size="sm" disabled={!active}>Review and send</Button>
          </div>
        </form>

        <div className="mt-5 border-t border-line pt-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Past hardship grants</p>
          {grantsHistory.isPending ? (
            <Skeleton className="mt-2 h-12 w-full" />
          ) : (grantsHistory.data?.data.length ?? 0) === 0 ? (
            <p className="mt-2 text-sm text-body">No emergency grants have been sent to {first} yet.</p>
          ) : (
            <ul className="mt-2 divide-y divide-line/60 text-sm">
              {grantsHistory.data!.data.map((g) => (
                <li key={g.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div>
                    <p className="font-semibold tabular-nums text-ink">{formatNaira(g.amount_kobo)}</p>
                    <p className="text-xs text-body">
                      {g.reason} · {new Date(g.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                    </p>
                  </div>
                  <Badge tone={g.status === "disbursed" ? "success" : g.status === "failed" ? "danger" : "warning"}>
                    {g.status}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>

      <Card title="Consent records">
        <p className="-mt-2 mb-4 text-sm text-body">Proof that {first} agreed to receive salaries and early pay — keeps your business protected under Nigerian law.</p>
        {consents.isPending ? (
          <Skeleton className="h-16 w-full" />
        ) : (
          <ul className="space-y-4">
            {CONSENTS.map((c) => {
              const r = recorded(c.type);
              return (
                <li key={c.type} className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-ink">{c.label}</p>
                    <div className="mt-1">
                      {r ? <Badge tone="success">Recorded {new Date(r.consented_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</Badge> : <Badge>Not recorded</Badge>}
                    </div>
                  </div>
                  {r && (
                    <Button
                      size="sm"
                      block={false}
                      variant="ghost"
                      onClick={() =>
                        canEdit
                          ? record.mutate(
                              { consent_type: c.type, granted: false },
                              { onSuccess: () => toast("Consent withdrawn"), onError: (e) => toast(msg(e), "error") },
                            )
                          : setDenied("withdraw a consent")
                      }
                    >
                      Withdraw
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <div className="mt-4 flex justify-end border-t border-line pt-4">
          <Button block={false} size="sm" onClick={() => (canEdit ? setConsentOpen(true) : setDenied("record a consent"))}>Record a consent</Button>
        </div>
      </Card>

      <section className="rounded-2xl bg-brand-soft/60 p-6">
        <h2 className="text-xl font-bold text-dark">Terminate employment</h2>
        <p className="mt-2 text-body">Stops {first}&apos;s sign-in and removes them from future payrolls. This cannot be undone in this release.</p>
        <div className="mt-4 sm:max-w-xs">
          <Button variant="danger-outline" disabled={!active} onClick={() => (canEdit ? setTerminateOpen(true) : setDenied("terminate employment"))}>Terminate</Button>
        </div>
      </section>

      <NoPermissionModal open={denied !== null} onClose={() => setDenied(null)} action={denied ?? ""} />

      {/* Review hardship grant */}
      <Modal open={review !== null} onClose={() => setReview(null)} title={`Send a hardship grant to ${first}?`} description="This pays out of your funding account. It cannot be recalled once sent.">
        {review && (
          <>
            <dl className="divide-y divide-line/70 rounded-lg border border-line text-sm">
              <Row k="Amount" v={formatNaira(parseNairaToKobo(review.amount) ?? 0)} />
              <Row k="Reason" v={review.reason} />
              <Row k="Deducted from pay" v="No" />
            </dl>
            <FieldError message={grantError ?? undefined} />
            <div className="mt-5 grid grid-cols-2 gap-3">
              <Button variant="secondary" onClick={() => setReview(null)}>Back</Button>
              <Button
                loading={grant.isPending}
                onClick={() =>
                  grant.mutate(
                    { amount: parseNairaToKobo(review.amount) ?? 0, reason: review.reason, key: grantKey ?? crypto.randomUUID() },
                    {
                      onSuccess: () => {
                        setGrantKey(null);
                        setReview(null);
                        gf.reset();
                        toast(`Hardship grant sent to ${first}`);
                      },
                      onError: (e) => setGrantError(msg(e)),
                    },
                  )
                }
              >
                Send grant
              </Button>
            </div>
          </>
        )}
      </Modal>

      {/* Record a consent */}
      <Modal open={consentOpen} onClose={() => setConsentOpen(false)} title="Record a consent" description={`Record that ${first} agreed to this, so there is a dated record.`}>
        <SelectField label="Consent" options={CONSENTS.map((c) => ({ value: c.type, label: c.label }))} placeholder="Choose" {...consentType.register("type")} />
        <div className="mt-5 grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={() => setConsentOpen(false)}>Cancel</Button>
          <Button
            loading={record.isPending}
            onClick={() =>
              record.mutate(
                { consent_type: consentType.getValues("type"), granted: true },
                { onSuccess: () => { setConsentOpen(false); toast("Consent recorded"); }, onError: (e) => toast(msg(e), "error") },
              )
            }
          >
            Record
          </Button>
        </div>
      </Modal>

      {/* Terminate */}
      <Modal open={terminateOpen} onClose={() => setTerminateOpen(false)} title={`Terminate ${name}?`} description="This takes effect immediately and cannot be undone in this release.">
        <ul className="mb-4 space-y-2 rounded-lg bg-brand-soft/60 p-3 text-sm text-body">
          <li>{first}&apos;s worker app sign-in stops. Their next action signs them out.</li>
          <li>They are skipped by every future payroll.</li>
          <li>Any retry of an old failed payment to them is stopped, so it is never paid by mistake.</li>
          <li>Their record becomes read-only. History and payslips are kept.</li>
        </ul>
        <form
          noValidate
          className="space-y-4"
          onSubmit={tf.handleSubmit((v) => {
            const label = TERMINATE_REASONS.find((r) => r.value === v.reason)?.label ?? v.reason;
            terminate.mutate(
              { reason: v.note ? `${label}: ${v.note}` : label },
              { onSuccess: () => { setTerminateOpen(false); setTerminated(true); }, onError: (e) => tf.setError("reason", { message: msg(e) }) },
            );
          })}
        >
          <SelectField label="Reason" options={[...TERMINATE_REASONS]} error={tf.formState.errors.reason?.message} {...tf.register("reason")} />
          <TextField label="Note for the record (optional)" {...tf.register("note")} />
          <div className="grid grid-cols-2 gap-3">
            <Button variant="secondary" onClick={() => setTerminateOpen(false)}>Keep employed</Button>
            <Button type="submit" variant="danger" loading={terminate.isPending}>Terminate {first}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={terminated} onClose={() => router.push("/staff")} icon={<ModalIcon tone="success" />} title="Successfully terminated" description={`${name} has been dismissed and terminated effective immediately.`}>
        <Button data-autofocus onClick={() => router.push("/staff")}>Done</Button>
      </Modal>
    </>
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
