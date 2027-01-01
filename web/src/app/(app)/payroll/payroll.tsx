"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { PayrollDetail } from "@/components/payroll/payroll-detail";
import { RunPayrollModal } from "@/components/payroll/run-payroll-modal";
import { Locked } from "@/components/app/locked";
import { StatutoryScheduleCard } from "@/components/payroll/statutory-schedule";
import { Timesheets } from "@/components/payroll/timesheets";
import { NoPermissionModal, useCanEdit, useIsAdmin } from "@/components/staff/permission";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, InlineError, Skeleton } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page";
import { usePayrolls } from "@/hooks/queries";
import { periodLabel } from "@/lib/format";
import { formatNaira } from "@/lib/money";

export function Payroll() {
  return (
    <Suspense>
      <PayrollInner />
    </Suspense>
  );
}

function PayrollInner() {
  const params = useSearchParams();
  const isAdmin = useIsAdmin();
  const canEdit = useCanEdit();
  const { data, isPending, isError, refetch } = usePayrolls(12);
  const [run, setRun] = useState(params.get("run") === "1" && isAdmin);
  const [denied, setDenied] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const rows = data?.data ?? [];
  const selected = openId ?? rows[0]?.id ?? null;

  return (
    <div>
      <PageHeader
        eyebrow="Pay your team"
        title="Pay Salaries"
        subtitle="Pay everyone with one click and see exactly who has been paid."
        actions={<Button block={false} size="sm" onClick={() => (canEdit ? setRun(true) : setDenied(true))}>Pay salaries now</Button>}
      />

      {isError && <div className="mt-5"><InlineError message="We couldn't load your payrolls." onRetry={() => void refetch()} /></div>}

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[380px_minmax(0,1fr)]">
        <Card title="History" className="rise">
          {isPending ? (
            <Skeleton className="h-32 w-full" />
          ) : rows.length === 0 ? (
            <EmptyState title="No payroll yet" body="Run your first payroll to see it here." />
          ) : (
            <ul className="-mx-2 space-y-1">
              {rows.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => setOpenId(p.id)}
                    aria-current={selected === p.id}
                    className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-3 text-left hover:bg-brand-soft ${selected === p.id ? "bg-brand-soft" : ""}`}
                  >
                    <span>
                      <span className="block font-semibold text-ink">{periodLabel(p.period)}</span>
                      <span className="block text-sm text-body">{formatNaira(p.total_amount)}</span>
                    </span>
                    <Badge tone={p.summary.outcome === "paid" ? "success" : p.summary.outcome === "failed" ? "danger" : "warning"}>{p.summary.outcome.replace("_", " ")}</Badge>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="space-y-4">
          {selected && <PayrollDetail key={selected} id={selected} />}
          <Timesheets />
          <Locked title="Your tax and pension sheet, worked out for you" points={["PAYE and pension for every worker", "Ready to send to the tax office"]}>
            <StatutoryScheduleCard />
          </Locked>
        </div>
      </div>

      <RunPayrollModal open={run && canEdit} onClose={() => setRun(false)} />
      {/* run stays true when a link asked to pay but the business is locked */}
      <NoPermissionModal open={denied || (run && !canEdit)} onClose={() => { setDenied(false); setRun(false); }} action="run payroll" />
    </div>
  );
}
