"use client";

import { type Column, DataTable } from "@/components/ui/data-table";
import { Money } from "@/components/ui/money";
import { Meter } from "@/components/ui/stat";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useIsAdmin, NoPermissionModal } from "@/components/staff/permission";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, InlineError, Skeleton } from "@/components/ui/card";
import { FieldError, SelectField, TextField } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { usePayroll, useResolveItem, useRetryPayroll } from "@/hooks/queries";
import { ApiError } from "@/lib/api";
import { periodLabel } from "@/lib/format";
import { formatNaira } from "@/lib/money";
import { type ResolveValues, resolveSchema } from "@/lib/schemas/settings";
import type { PayrollItem } from "@/lib/types";
import { useToasts } from "@/stores/toast";

const TONE = { completed: "success", failed: "danger", processing: "warning", pending: "neutral" } as const;
const LABEL = { completed: "Paid", failed: "Failed", processing: "Sent", pending: "Queued" } as const;

export function PayrollDetail({ id }: { id: string }) {
  const { data, isPending, isError, refetch } = usePayroll(id);
  const isAdmin = useIsAdmin();
  const toast = useToasts((s) => s.push);
  const retry = useRetryPayroll();
  const [retryOpen, setRetryOpen] = useState(false);
  const [resolving, setResolving] = useState<PayrollItem | null>(null);
  const [denied, setDenied] = useState(false);

  if (isPending) return <Skeleton className="h-48 w-full" />;
  if (isError || !data) return <InlineError message="We couldn't load this payroll." onRetry={() => void refetch()} />;

  const failed = data.items.filter((i) => i.status === "failed");
  const stuck = data.summary.stuck ? data.items.filter((i) => i.status === "processing") : [];

  // "Problem" and "Action" only appear when there is something to show.
  const all: Column<PayrollItem>[] = [
    { head: "Name", phone: "title", cell: (i) => <span className="font-semibold">{i.employee_name}</span> },
    {
      head: "Amount",
      cell: (i) => (
        <>
          <span className="text-base font-bold text-dark"><Money kobo={i.amount} /></span>
          {i.advances_deducted_kobo ? <span className="block text-xs text-muted">after {formatNaira(i.advances_deducted_kobo)} advance recovered</span> : null}
        </>
      ),
    },
    { head: "Status", phone: "corner", cell: (i) => <Badge tone={TONE[i.status]}>{LABEL[i.status]}</Badge> },
    { head: "Problem", cell: (i) => i.error_message && <span className="text-sm text-danger">{i.error_message}</span> },
    {
      head: "Action",
      right: true,
      cell: (i) =>
        data.summary.stuck && i.status === "processing" ? (
          <Button size="sm" block={false} variant="secondary" className="ml-auto" onClick={() => (isAdmin ? setResolving(i) : setDenied(true))}>Resolve</Button>
        ) : null,
    },
  ];
  const columns = all.filter((c) => (c.head !== "Problem" || failed.length > 0) && (c.head !== "Action" || stuck.length > 0));

  return (
    <Card title={`${periodLabel(data.period)} payroll`}>
      <div className="-mt-2 mb-4 flex flex-wrap items-center gap-2 text-sm text-body">
        <Badge tone={data.summary.outcome === "paid" ? "success" : data.summary.outcome === "failed" ? "danger" : "warning"}>
          {data.summary.outcome.replace("_", " ")}
        </Badge>
        <span>{data.summary.paid_items} paid · {data.summary.failed_items} failed · {data.summary.processing_items + data.summary.pending_items} waiting</span>
      </div>
      <Meter className="mb-4" value={data.summary.paid_items} max={data.items.length} label="People paid" />

      {failed.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-danger-soft p-3 text-sm">
          <span className="text-danger">{failed.length} {failed.length === 1 ? "payment" : "payments"} failed.</span>
          <Button size="sm" block={false} variant="danger-outline" onClick={() => (isAdmin ? setRetryOpen(true) : setDenied(true))}>Resend failed</Button>
        </div>
      )}
      {stuck.length > 0 && (
        <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber">
          {stuck.length} {stuck.length === 1 ? "payment has" : "payments have"} been with the bank much longer than normal. Check your bank statement, then resolve each one below.
        </p>
      )}

      <div className="-mx-5 sm:-mx-6">
        <DataTable
          label={`${periodLabel(data.period)} payments`}
          rows={data.items}
          keyOf={(i) => i.id}
          columns={columns}
        />
      </div>

      <Modal open={retryOpen} onClose={() => setRetryOpen(false)} title={`Resend ${failed.length} failed ${failed.length === 1 ? "payment" : "payments"}?`} description="Only failed payments are resent. People already paid are never paid twice.">
        <ul className="divide-y divide-line/70 rounded-lg border border-line text-sm">
          {failed.map((f) => (
            <li key={f.id} className="flex justify-between gap-3 px-4 py-3">
              <span className="font-semibold text-ink">{f.employee_name}</span>
              <span className="text-body">{formatNaira(f.amount)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={() => setRetryOpen(false)}>Cancel</Button>
          <Button
            loading={retry.isPending}
            onClick={() =>
              retry.mutate(id, {
                onSuccess: () => { setRetryOpen(false); toast("Failed payments resent"); },
                onError: (e) => toast(e instanceof ApiError ? e.message : "Could not resend", "error"),
              })
            }
          >
            Resend {failed.length} {failed.length === 1 ? "payment" : "payments"}
          </Button>
        </div>
      </Modal>

      {resolving && <ResolveModal payrollId={id} item={resolving} onClose={() => setResolving(null)} />}
      <NoPermissionModal open={denied} onClose={() => setDenied(false)} action="change payroll" />
    </Card>
  );
}

function ResolveModal({ payrollId, item, onClose }: { payrollId: string; item: PayrollItem; onClose: () => void }) {
  const resolve = useResolveItem(payrollId);
  const toast = useToasts((s) => s.push);
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors } } = useForm<ResolveValues>({ resolver: zodResolver(resolveSchema), defaultValues: { note: "", evidence: "" } });
  return (
    <Modal open onClose={onClose} title={`Resolve ${item.employee_name}'s payment`} description={`${formatNaira(item.amount)} has been with the bank too long. Check your bank statement, then record what happened.`}>
      <form
        noValidate
        className="space-y-4"
        onSubmit={handleSubmit((v) =>
          resolve.mutate(
            { itemId: item.id, ...v },
            { onSuccess: () => { onClose(); toast("Payment resolved"); }, onError: (e) => setError(e instanceof ApiError ? e.message : "Could not save") },
          ),
        )}
      >
        <SelectField label="What happened?" options={[{ value: "paid", label: "It was paid" }, { value: "failed", label: "It failed (the bank rejected it)" }]} error={errors.outcome?.message} {...register("outcome")} />
        <TextField label="Note for the record" error={errors.note?.message} {...register("note")} />
        <TextField label="Evidence (statement file name, optional)" {...register("evidence")} />
        <FieldError message={error ?? undefined} />
        <div className="grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={resolve.isPending}>Save resolution</Button>
        </div>
      </form>
    </Modal>
  );
}
