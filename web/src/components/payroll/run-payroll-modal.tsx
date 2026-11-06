"use client";

import { AlertTriangle } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useBillingQuote, useCreatePayroll, useEmployees, useFunding } from "@/hooks/queries";
import { ApiError } from "@/lib/api";
import { currentPeriod, periodLabel } from "@/lib/format";
import { formatNaira } from "@/lib/money";
import { useToasts } from "@/stores/toast";

export function RunPayrollModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const period = currentPeriod();
  const staff = useEmployees(1, 100);
  const funding = useFunding();
  const create = useCreatePayroll();
  const toast = useToasts((s) => s.push);
  const [error, setError] = useState<string | null>(null);
  // One key per "send" decision: a retry after a timeout reuses it, so it can never run twice.
  const key = useRef<string | null>(null);

  const active = (staff.data?.data ?? []).filter((e) => e.is_active);
  const monthly = active.filter((e) => e.wage_type === "salaried");
  const hourlyCount = active.length - monthly.length;
  // The list call returns at most 100 people; the server pays everyone regardless.
  const total = staff.data?.total ?? active.length;
  const truncated = total > (staff.data?.data.length ?? 0);
  // An ESTIMATE of the salaried part only: hourly pay comes from approved
  // timesheets and is worked out by the server when the run is created.
  const estimate = monthly.reduce((n, e) => n + e.salary, 0);
  const quote = useBillingQuote(estimate, open);
  const fee = quote.data?.fee_kobo ?? 0;

  const send = () => {
    setError(null);
    key.current ??= crypto.randomUUID();
    create.mutate(
      { period, key: key.current },
      {
        onSuccess: () => {
          key.current = null;
          onClose();
          toast(`${periodLabel(period)} payroll is on its way to the bank`);
        },
        onError: (e) =>
          setError(
            e instanceof ApiError && e.status === 409
              ? `Payroll for ${periodLabel(period)} has already been created.`
              : e instanceof ApiError
                ? e.message
                : "Something went wrong. Nothing was sent.",
          ),
      },
    );
  };

  return (
    <Modal open={open} onClose={onClose} wide title={`Send ${periodLabel(period)} payroll to the bank?`} description="Review before you send. Each person's payment moves from Queued to Sent to Paid.">
      <dl className="divide-y divide-line/70 rounded-lg border border-line text-sm">
        <Line k="Period" v={periodLabel(period)} />
        <Line k="People to be paid" v={staff.isPending ? "…" : truncated ? `${total}` : `${active.length}${hourlyCount ? ` (${hourlyCount} hourly, paid from approved timesheets)` : ""}`} />
        <Line k={truncated ? "Monthly salaries (first 100 people only)" : "Monthly salaries (estimate)"} v={formatNaira(estimate)} hint={truncated ? "The server pays everyone. This figure and the fee below are for the first 100 only." : undefined} />
        <Line k="Prometheus fee" v={quote.isPending && estimate > 0 ? "…" : formatNaira(fee)} hint="Bank transfer charges are on us." />
        <Line k="Paid from" v={funding.isPending ? "…" : funding.data?.account ? `${funding.data.account.account_name} · ${funding.data.account.bank_name}` : "No funding account yet"} />
      </dl>

      <div className="mt-4 flex gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber">
        <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
        <p><strong>Payments cannot be recalled once they are sent.</strong> Check the list before you send. If you expect someone to be missing, fix it first.</p>
      </div>
      <FieldError message={error ?? undefined} />

      <div className="mt-5 grid grid-cols-2 gap-3">
        <Button variant="secondary" onClick={onClose} data-autofocus>Back to review</Button>
        <Button onClick={send} loading={create.isPending} disabled={active.length === 0}>Confirm and send</Button>
      </div>
    </Modal>
  );
}

function Line({ k, v, hint }: { k: string; v: string; hint?: string }) {
  return (
    <div className="flex justify-between gap-4 px-4 py-3">
      <dt className="text-body">{k}{hint && <span className="block text-xs text-muted">{hint}</span>}</dt>
      <dd className="text-right font-semibold text-ink">{v}</dd>
    </div>
  );
}
