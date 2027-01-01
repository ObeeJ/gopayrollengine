"use client";

import { CheckCircle2, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, Skeleton } from "@/components/ui/card";
import { useLegalPosture } from "@/hooks/queries";

export function LegalShieldCard() {
  const { data, isPending } = useLegalPosture();

  if (isPending) return <Card title="Is your business safe?"><Skeleton className="h-32 w-full" /></Card>;
  if (!data) return null;

  return (
    <Card title="Is your business safe?">
      <div className="-mt-2 mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-body">
          {data.all_clear ? "Everything is in order. Nothing to do here." : "Tick off each item below to stay safe under Nigerian law."}
        </p>
        <Badge tone={data.all_clear ? "success" : "warning"}>
          {data.passed_count} of {data.total_checks} safe
        </Badge>
      </div>

      <ul className="divide-y divide-line/60 text-sm">
        {data.checks.map((c) => (
          <li key={c.code} className="flex items-start gap-2.5 py-3">
            {c.passed ? (
              <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
            ) : (
              <ShieldAlert size={18} className="mt-0.5 shrink-0 text-amber" aria-hidden="true" />
            )}
            <div>
              <p className="font-semibold text-ink">{c.title}</p>
              {!c.passed && c.action_hint && <p className="mt-0.5 text-sm text-body">{c.action_hint}</p>}
            </div>
          </li>
        ))}
      </ul>

      {data.rebate_active && (
        <p className="mt-4 rounded-lg bg-brand-soft/60 px-3.5 py-2.5 text-sm font-medium text-brand-dark">
          Your 25% discount is on — you pay ₦9 for every ₦1,000 of salaries.
        </p>
      )}
    </Card>
  );
}
