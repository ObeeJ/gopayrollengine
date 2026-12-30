"use client";

import { CheckCircle2, ShieldAlert, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, Skeleton } from "@/components/ui/card";
import { useLegalPosture } from "@/hooks/queries";

export function LegalShieldCard() {
  const { data, isPending } = useLegalPosture();

  if (isPending) return <Card title="Nigerian Legal & Regulatory Shield"><Skeleton className="h-32 w-full" /></Card>;
  if (!data) return null;

  return (
    <Card title="Nigerian Legal & Regulatory Shield">
      <div className="-mt-2 mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-body">
          Plain-English safety check so your business stays protected by Nigerian law automatically.
        </p>
        <Badge tone={data.all_clear ? "success" : "warning"}>
          {data.passed_count} / {data.total_checks} active
        </Badge>
      </div>

      <ul className="divide-y divide-line/60 text-sm">
        {data.checks.map((c) => (
          <li key={c.code} className="flex items-start justify-between gap-3 py-3">
            <div className="flex items-start gap-2.5">
              {c.passed ? (
                <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
              ) : (
                <ShieldAlert size={17} className="mt-0.5 shrink-0 text-amber" aria-hidden="true" />
              )}
              <div>
                <p className="font-semibold text-ink">
                  {c.title}{" "}
                  <span className="ml-1 font-mono text-xs font-normal text-muted">({c.regulation})</span>
                </p>
                {!c.passed && c.action_hint && (
                  <p className="mt-0.5 text-xs text-body">{c.action_hint}</p>
                )}
              </div>
            </div>
            <Badge tone={c.passed ? "success" : "warning"}>{c.passed ? "Protected" : "Action needed"}</Badge>
          </li>
        ))}
      </ul>

      {data.rebate_active && (
        <div className="mt-4 flex items-center gap-2 rounded-lg bg-brand-soft/60 px-3.5 py-2.5 text-xs font-medium text-brand-dark">
          <ShieldCheck size={15} aria-hidden="true" />
          Your 25% discount is active — you only pay ₦9 per ₦1,000 of salaries!
        </div>
      )}
    </Card>
  );
}
