"use client";

import { Money } from "@/components/ui/money";
import { Check, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Locked } from "@/components/app/locked";
import { Badge } from "@/components/ui/badge";
import { Card, InlineError, Skeleton } from "@/components/ui/card";
import { CountUp } from "@/components/ui/motion";
import { PageHeader } from "@/components/ui/page";
import { Tabs } from "@/components/ui/tabs";
import { useCompliance, usePredictive, useWorkforce } from "@/hooks/queries";
import { ApiError } from "@/lib/api";
import { formatNaira } from "@/lib/money";
import { useSession } from "@/stores/auth";

type Tab = "forecast" | "compliance";
const TIERS: Record<string, { label: string; hint: string }> = {
  healthy: { label: "Healthy", hint: "Rarely draw" },
  elevated: { label: "Elevated", hint: "Draw most months" },
  strained: { label: "Strained", hint: "Draw early in the period" },
  dependent: { label: "Dependent", hint: "Rely on advances to get by" },
};

export function Insights() {
  const router = useRouter();
  const params = useSearchParams();
  const tab: Tab = params.get("tab") === "compliance" ? "compliance" : "forecast";
  return (
    <div className="max-w-5xl">
      <PageHeader title="Reports" subtitle="How much cash you need for next payday, and your safety records." />
      <div className="rise mt-5" style={{ "--d": "60ms" } as React.CSSProperties}>
        <Tabs label="Insight sections" value={tab} onChange={(t) => router.replace(`/insights${t === "compliance" ? "?tab=compliance" : ""}`)} tabs={[{ id: "forecast", label: "Next payday & team health" }, { id: "compliance", label: "Safety check" }]} />
      </div>
      <div className="mt-5">
        <Locked title="Know how much you need before payday" points={["A forecast of your next payroll", "How your team is coping, shown as a group and never by name"]}>
          <div className="space-y-4">{tab === "forecast" ? <Forecast /> : <Compliance />}</div>
        </Locked>
      </div>
    </div>
  );
}

function Forecast() {
  const predictive = usePredictive();
  const dep = useWorkforce();
  return (
    <>
      <Card title="Cash needed for coming payroll" className="rise">
        {predictive.isPending ? (
          <Skeleton className="h-24 w-full" />
        ) : predictive.isError ? (
          <InlineError message="We couldn't work out your forecast." onRetry={() => void predictive.refetch()} />
        ) : (
          <div className="flex flex-wrap items-center gap-6">
            <p className="text-4xl font-bold tracking-tight text-ink"><Money count kobo={predictive.data.predicted_amount} /></p>
            <div className="space-y-1">
              <Badge tone={predictive.data.risk_level === "Low" ? "success" : "warning"}>{predictive.data.risk_level} risk</Badge>
              <p className="text-sm text-body">{predictive.data.message}</p>
            </div>
          </div>
        )}
      </Card>

      <Card title="How much staff rely on advances" className="rise">
        <p className="-mt-2 mb-4 text-sm text-body">This is a guide to how your team is coping, not a judgement on anyone. Only group totals are shown, never individuals.</p>
        {dep.isPending ? (
          <Skeleton className="h-24 w-full" />
        ) : dep.isError ? (
          <InlineError message="We couldn't load this." onRetry={() => void dep.refetch()} />
        ) : dep.data.suppressed ? (
          <p className="rounded-lg bg-brand-soft/60 p-4 text-sm text-body">{dep.data.suppressed_reason ?? "Too few staff to show this without identifying someone."}</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {(dep.data.breakdown ?? []).map((b) => {
              const t = TIERS[b.tier] ?? { label: b.tier, hint: "" };
              return (
                <div key={b.tier} className="lift rounded-xl border border-line/70 p-4">
                  <p className="text-sm font-semibold text-body">{t.label}</p>
                  <p className="mt-2 text-3xl font-bold text-ink">{b.suppressed ? "Fewer than 10" : <><CountUp value={b.count ?? 0} /> staff</>}</p>
                  <p className="mt-1 text-xs text-muted">{t.hint}</p>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </>
  );
}

function Compliance() {
  const { session } = useSession();
  const allowed = session?.role === "compliance";
  const { data, isPending, isError, error, refetch } = useCompliance(allowed);
  if (!allowed)
    return (
      <Card>
        <p className="font-bold text-ink">Detailed audit reports are for your auditor / compliance login</p>
        <p className="mt-1 text-sm text-body">
          For your everyday Nigerian law &amp; 25% discount check, open{" "}
          <Link href="/policy" className="font-semibold text-brand hover:underline">
            Rules &amp; Wallet
          </Link>
          . To give an accountant auditor access, open{" "}
          <Link href="/settings" className="font-semibold text-brand hover:underline">
            Settings → Manage Access
          </Link>
          .
        </p>
      </Card>
    );
  if (isPending) return <Skeleton className="h-48 w-full" />;
  if (isError) return <InlineError message={error instanceof ApiError ? error.message : "We couldn't build the report."} onRetry={() => void refetch()} />;
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Payroll batches (30 days)" value={String(data.payroll_summary.total_batches)} note={`${data.payroll_summary.success_rate_pct.toFixed(1)}% paid successfully`} />
        <Stat label="Disbursed (30 days)" value={formatNaira(data.payroll_summary.total_disbursed)} note="Confirmed by the bank" />
        <Stat label="Active consents" value={String(data.consent_summary.active_consents)} note={`${data.consent_summary.withdrawals} withdrawn`} />
      </div>
      <Card title="Security checks">
        <ul className="grid gap-2 sm:grid-cols-2">
          {Object.entries(data.security_checks).map(([k, ok]) => (
            <li key={k} className="flex items-center gap-2 text-sm text-ink">
              {ok ? <Check size={16} className="text-brand" role="img" aria-label="Passing" /> : <X size={16} className="text-danger" role="img" aria-label="Failing" />}
              {k.replace(/_/g, " ")}
            </li>
          ))}
        </ul>
      </Card>
      <p className="text-xs text-muted">Generated {new Date(data.generated_at).toLocaleString("en-GB")} · {data.audit_summary.total_events} audit events · BVN checks {data.bvn_summary.total_verified} verified, {data.bvn_summary.total_failed} failed</p>
    </>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="lift rise rounded-2xl border border-line/70 bg-white p-5 shadow-sm">
      <p className="text-sm font-semibold text-body">{label}</p>
      <p className="mt-2 text-3xl font-bold text-ink">{value}</p>
      <p className="mt-2 text-sm text-body">{note}</p>
    </div>
  );
}
