"use client";

import { Download, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, InlineError, Skeleton } from "@/components/ui/card";
import { Switch } from "@/components/ui/field";
import { useStatutorySchedule } from "@/hooks/queries";
import { formatNaira } from "@/lib/money";

export function StatutoryScheduleCard() {
  const [includeNhf, setIncludeNhf] = useState(false);
  const { data, isPending, isError, refetch } = useStatutorySchedule(includeNhf);

  const exportCsv = () => {
    if (!data) return;
    const header = [
      "Employee Name",
      "Wage Type",
      "Monthly Gross (NGN)",
      "Monthly PAYE Tax (NGN)",
      "Employee Pension 8% (NGN)",
      "Employer Pension 10% (NGN)",
      "NHF 2.5% (NGN)",
      "Net After Statutory (NGN)",
      "Tax Exempt (<800k/yr)",
      "Labour Act 1/3 Safe EWA Cap (NGN)",
    ].join(",");
    const rows = data.lines.map((l) =>
      [
        `"${l.employee_name.replace(/"/g, '""')}"`,
        l.wage_type,
        (l.monthly_gross_kobo / 100).toFixed(2),
        (l.monthly_paye_kobo / 100).toFixed(2),
        (l.employee_pension_kobo / 100).toFixed(2),
        (l.employer_pension_kobo / 100).toFixed(2),
        (l.nhf_kobo / 100).toFixed(2),
        (l.net_after_statutory_kobo / 100).toFixed(2),
        l.tax_exempt_under_800k ? "YES" : "NO",
        (l.labour_act_safe_ewa_cap_kobo / 100).toFixed(2),
      ].join(","),
    );
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `haytcharr-statutory-schedule-${new Date().toISOString().slice(0, 7)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Card title="PAYE Tax & Pension Schedule (Nigeria Tax Act)">
      <div className="-mt-2 mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-sm text-body">
          Your monthly government tax &amp; pension sheet in plain Naira. Good news: workers earning up to ₦800,000/year (~₦72,000/month) pay <strong>₦0 government tax</strong> by law.
        </p>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-body">
            <span>Include NHF (2.5%)</span>
            <Switch label="Include NHF (2.5%)" checked={includeNhf} onChange={setIncludeNhf} />
          </div>
          {data && data.lines.length > 0 && (
            <Button variant="secondary" block={false} size="sm" onClick={exportCsv}>
              <Download size={14} aria-hidden="true" /> Export CSV
            </Button>
          )}
        </div>
      </div>

      {isError && <InlineError message="We couldn't load your statutory tax schedule." onRetry={() => void refetch()} />}
      {isPending ? (
        <Skeleton className="h-32 w-full" />
      ) : data && data.lines.length === 0 ? (
        <p className="py-4 text-sm text-body">Add active staff to generate your automatic PAYE and Pension schedule.</p>
      ) : data ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-line bg-surface p-3.5">
              <p className="text-xs font-medium text-muted">Monthly PAYE due</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-dark">{formatNaira(data.total_monthly_paye_kobo)}</p>
              <p className="mt-0.5 text-xs text-body">{data.tax_exempt_employees} of {data.active_employees} staff tax-exempt</p>
            </div>
            <div className="rounded-lg border border-line bg-surface p-3.5">
              <p className="text-xs font-medium text-muted">Employee Pension (8%)</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-dark">{formatNaira(data.total_employee_pension_kobo)}</p>
            </div>
            <div className="rounded-lg border border-line bg-surface p-3.5">
              <p className="text-xs font-medium text-muted">Employer Pension (10%)</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-dark">{formatNaira(data.total_employer_pension_kobo)}</p>
            </div>
            <div className="rounded-lg border border-brand-line bg-brand-soft/50 p-3.5">
              <p className="text-xs font-medium text-brand-dark">Total tax &amp; pension due</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-dark">{formatNaira(data.total_employer_remittance_kobo)}</p>
              <p className="mt-0.5 flex items-center gap-1 text-xs text-brand-dark">
                <ShieldCheck size={12} aria-hidden="true" /> Safe 1/3 early-pay limit checked
              </p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line bg-surface uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Staff</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Gross</th>
                  <th className="px-3 py-2.5 text-right font-semibold">PAYE Tax</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Pension (8%)</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Safe 1/3 Early-Pay Limit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {data.lines.slice(0, 12).map((l) => (
                  <tr key={l.employee_id}>
                    <td className="px-3 py-2.5 font-semibold text-ink">
                      {l.employee_name}{" "}
                      {l.tax_exempt_under_800k && <Badge tone="success">₦0 Tax</Badge>}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-body">{formatNaira(l.monthly_gross_kobo)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-ink">{formatNaira(l.monthly_paye_kobo)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-body">{formatNaira(l.employee_pension_kobo)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-brand-dark">{formatNaira(l.labour_act_safe_ewa_cap_kobo)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </Card>
  );
}
