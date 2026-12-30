"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, InlineError, Skeleton } from "@/components/ui/card";
import { MoneyField } from "@/components/ui/field";
import { CountUp } from "@/components/ui/motion";
import { PageHeader } from "@/components/ui/page";
import { useBillingPricing, useBillingQuote, useBillingStatement } from "@/hooks/queries";
import { formatBps, formatNaira, parseNairaToKobo } from "@/lib/money";

function monthLabel(m: string) {
  const [y, mo] = m.split("-").map(Number);
  return new Date(Date.UTC(y, mo - 1, 1)).toLocaleString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}

export function Billing() {
  const { data, isPending, isError, refetch } = useBillingStatement();
  const rateCard = useBillingPricing();
  const [simNaira, setSimNaira] = useState("2,500,000");
  const simKobo = parseNairaToKobo(simNaira) ?? 0;
  const quote = useBillingQuote(simKobo, simKobo > 0);

  return (
    <div className="max-w-4xl">
      <PageHeader
        eyebrow="Simple, honest charges"
        title="Billing & Rebates"
        subtitle="Just ₦12 per ₦1,000 of salaries (1.20%) — or ₦9 per ₦1,000 (25% off) when your salary wallet is funded early. Bank transfer charges are free, and workers pay ₦0."
      />
      {isError && (
        <div className="mt-5">
          <InlineError message="We couldn't load your billing." onRetry={() => void refetch()} />
        </div>
      )}
      {isPending ? (
        <Skeleton className="mt-6 h-64 w-full" />
      ) : data ? (
        <div className="mt-6 space-y-4 [&>*]:rise">
          <div className="grid gap-4 sm:grid-cols-3">
            <Tile
              label={`${monthLabel(data.month)} net bill`}
              value={<CountUp value={data.total_fee_kobo} format={(n) => formatNaira(Math.round(n))} />}
              note={
                data.early_funding_active
                  ? `Saved ${formatNaira(data.early_funding_rebate_kobo ?? 0)} via 25% pool rebate`
                  : "Turn on funding coverage in Policy for 25% off"
              }
            />
            <Tile
              label="Salaries paid"
              value={formatNaira(data.payroll.volume_kobo)}
              note={`${data.payroll.payouts} payouts · ${formatBps(data.payroll.effective_bps)} base rate`}
            />
            <Tile
              label="Bank charges we covered"
              value={formatNaira(data.transfer_fees_absorbed_kobo)}
              note="Paid by haytcharr — never added to your bill"
            />
          </div>

          <Card title="How this month adds up">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line/70 text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="py-2 font-semibold">Salary paid in this band</th>
                  <th className="py-2 font-semibold">Rate</th>
                  <th className="py-2 text-right font-semibold">Fee</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {data.tiers.map((t, i) => {
                  const line = data.payroll.lines.find((l) => l.from_kobo === t.from_kobo);
                  return (
                    <tr key={i} className={line ? "" : "text-muted"}>
                      <td className="py-3">
                        {formatNaira(t.from_kobo)} – {t.up_to_kobo ? formatNaira(t.up_to_kobo) : "and above"}
                        {line && <span className="block text-xs text-body">{formatNaira(line.amount_kobo)} paid in this band</span>}
                      </td>
                      <td className="py-3 font-mono">{formatBps(t.rate_bps)}</td>
                      <td className="py-3 text-right font-mono font-semibold tabular-nums text-ink">{formatNaira(line?.fee_kobo ?? 0)}</td>
                    </tr>
                  );
                })}
                <tr>
                  <td className="py-3">
                    Earned-wage advances funded
                    <span className="block text-xs text-body">{formatNaira(data.advances.volume_kobo)} advanced · workers pay ₦0</span>
                  </td>
                  <td className="py-3 font-mono">{formatBps(data.advances.rate_bps)}</td>
                  <td className="py-3 text-right font-mono font-semibold tabular-nums text-ink">{formatNaira(data.advances.fee_kobo)}</td>
                </tr>
                {(data.early_funding_rebate_kobo ?? 0) > 0 && (
                  <tr className="text-brand-dark">
                    <td className="py-3 font-medium">Early-funding pool rebate (25% off payroll fee)</td>
                    <td className="py-3 font-mono">−25.00%</td>
                    <td className="py-3 text-right font-mono font-semibold tabular-nums">
                      −{formatNaira(data.early_funding_rebate_kobo ?? 0)}
                    </td>
                  </tr>
                )}
                <tr className="border-t-2 border-line">
                  <td className="py-3 font-bold text-ink" colSpan={2}>
                    Net Total
                  </td>
                  <td className="py-3 text-right font-mono text-lg font-bold tabular-nums text-ink">
                    {formatNaira(data.total_fee_kobo)}
                  </td>
                </tr>
              </tbody>
            </table>

            {data.next_tier && (
              <p className="mt-4 rounded-lg bg-brand-soft/60 p-3 text-sm text-ink">
                Pay {formatNaira(data.next_tier.remaining_kobo)} more in salaries this month and the rate on everything after that drops to{" "}
                <strong>{formatBps(data.next_tier.rate_bps)}</strong>.
              </p>
            )}
          </Card>

          {/* Pre-payroll quote simulator + Partner revenue share */}
          <div className="grid gap-4 md:grid-cols-2">
            <Card title="Estimate your next payroll fee">
              <p className="-mt-2 mb-3 text-xs text-body">
                Check the exact incremental fee before sending a batch.
              </p>
              <MoneyField
                label="Planned payroll amount (₦)"
                value={simNaira}
                onChange={(e) => setSimNaira(e.target.value)}
              />
              {quote.data && (
                <div className="mt-3 rounded-lg border border-line bg-surface p-3 text-xs">
                  <div className="flex justify-between">
                    <span className="text-body">Base incremental fee</span>
                    <span className="font-mono font-semibold text-ink">{formatNaira(quote.data.fee_kobo)}</span>
                  </div>
                  <div className="mt-1 flex justify-between text-brand-dark">
                    <span>With 25% pre-funded pool rebate</span>
                    <span className="font-mono font-semibold">{formatNaira(Math.round(quote.data.fee_kobo * 0.75))}</span>
                  </div>
                </div>
              )}
            </Card>

            <Card title="Everyone benefits (Rate card)">
              <div className="space-y-2.5 text-xs text-body">
                <div className="flex items-center justify-between">
                  <span>Staff withdrawal fee</span>
                  <Badge tone="success">{rateCard.data?.worker_fees === "none" ? "₦0 forever" : "₦0"}</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span>Monnify bank transfer charges</span>
                  <Badge tone="success">100% absorbed</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span>Employer pre-funded pool rebate</span>
                  <span className="font-mono font-semibold text-dark">
                    {formatBps(rateCard.data?.early_funding_rebate_bps ?? 2500)} off
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Local accountant / ward partner share</span>
                  <span className="font-mono font-semibold text-brand-dark">
                    {formatBps(rateCard.data?.partner_commission_bps ?? 1500)} recurring
                  </span>
                </div>
                {(data.partner_commission_preview_kobo ?? 0) > 0 && (
                  <p className="rounded-lg bg-brand-soft/60 p-2.5 text-ink">
                    Your referring accountant or ward partner earns{" "}
                    <strong className="font-mono">{formatNaira(data.partner_commission_preview_kobo ?? 0)}</strong> from this month&apos;s bill at no extra cost to you.
                  </p>
                )}
              </div>
            </Card>
          </div>

          <ul className="space-y-1 text-xs text-muted">
            {data.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function Tile({ label, value, note }: { label: string; value: React.ReactNode; note: string }) {
  return (
    <div className="card-surface lift rounded-xl border border-line bg-white p-5">
      <p className="text-sm font-medium text-body">{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-dark sm:text-3xl">{value}</p>
      <p className="mt-2 text-xs text-muted">{note}</p>
    </div>
  );
}
