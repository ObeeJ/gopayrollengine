"use client";

import { DataTable } from "@/components/ui/data-table";
import { Money } from "@/components/ui/money";
import { Stat } from "@/components/ui/stat";
import { Download, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, InlineError, Skeleton } from "@/components/ui/card";
import { Switch } from "@/components/ui/field";
import { useStatutorySchedule } from "@/hooks/queries";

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
          <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
            <Stat small strong label="Total tax & pension due" value={<Money count kobo={data.total_employer_remittance_kobo} />} note={<span className="flex items-center gap-1"><ShieldCheck size={14} aria-hidden="true" /> Safe 1/3 early-pay limit checked</span>} />
            <Stat small label="Monthly PAYE due" value={<Money count kobo={data.total_monthly_paye_kobo} />} note={`${data.tax_exempt_employees} of ${data.active_employees} staff tax-exempt`} />
            <Stat small label="Employee Pension (8%)" value={<Money count kobo={data.total_employee_pension_kobo} />} />
            <Stat small label="Employer Pension (10%)" value={<Money count kobo={data.total_employer_pension_kobo} />} />
          </div>

          <div className="-mx-5 sm:-mx-6">
            <DataTable
              label="Tax and pension for each worker"
              rows={data.lines.slice(0, 12)}
              keyOf={(l) => l.employee_id}
              columns={[
                { head: "Staff", phone: "title", cell: (l) => <span className="font-semibold">{l.employee_name}</span> },
                { head: "", phone: "corner", cell: (l) => l.tax_exempt_under_800k && <Badge tone="success">₦0 Tax</Badge> },
                { head: "Gross", right: true, cell: (l) => <span className="font-semibold"><Money kobo={l.monthly_gross_kobo} /></span> },
                { head: "PAYE Tax", right: true, cell: (l) => <Money kobo={l.monthly_paye_kobo} /> },
                { head: "Pension (8%)", right: true, cell: (l) => <Money kobo={l.employee_pension_kobo} /> },
                { head: "Safe early pay", right: true, cell: (l) => <span className="font-semibold text-brand-dark"><Money kobo={l.labour_act_safe_ewa_cap_kobo} /></span> },
              ]}
            />
          </div>
        </div>
      ) : null}
    </Card>
  );
}
