"use client";

import { DataTable } from "@/components/ui/data-table";
import { Money } from "@/components/ui/money";
import { Stat } from "@/components/ui/stat";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, InlineError, Skeleton } from "@/components/ui/card";
import { MoneyField } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page";
import { useBillingQuote, useBillingPricing, useBillingStatement } from "@/hooks/queries";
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
        title="My Bill"
        subtitle="You only pay when you pay salaries. Staff pay ₦0, and we cover the bank transfer charges."
      />
      {isError && (
        <div className="mt-5">
          <InlineError message="We couldn't load your bill." onRetry={() => void refetch()} />
        </div>
      )}
      {isPending ? (
        <Skeleton className="mt-6 h-64 w-full" />
      ) : data ? (
        <div className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <Stat
              strong
              label={`Your bill for ${monthLabel(data.month)}`}
              value={<Money count kobo={data.total_fee_kobo} />}
              note={
                data.early_funding_active
                  ? `You saved ${formatNaira(data.early_funding_rebate_kobo ?? 0)} (25% off for funding your wallet)`
                  : "Fund your salary wallet to get 25% off"
              }
            />
            <Stat
              label="Salaries paid this month"
              value={<Money count kobo={data.payroll.volume_kobo} />}
              note={`${data.payroll.payouts} workers paid`}
            />
            <Stat
              label="Bank charges we paid for you"
              value={<Money count kobo={data.transfer_fees_absorbed_kobo} />}
              note="Never added to your bill"
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Card title="Check the fee before you pay">
              <MoneyField
                label="Total salaries you plan to pay (₦)"
                value={simNaira}
                onChange={(e) => setSimNaira(e.target.value)}
              />
              {quote.data && (
                <div className="mt-3 rounded-lg border border-line bg-surface p-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-body">Our fee</span>
                    <span className="text-base font-bold text-ink"><Money count kobo={quote.data.fee_kobo} /></span>
                  </div>
                  <div className="mt-1 flex justify-between text-brand-dark">
                    <span>With 25% off (wallet funded)</span>
                    <span className="text-base font-bold"><Money count kobo={Math.round(quote.data.fee_kobo * 0.75)} /></span>
                  </div>
                </div>
              )}
            </Card>

            <Card title="What you never pay">
              <ul className="space-y-3 text-sm text-body">
                <li className="flex items-center justify-between gap-3">
                  <span>Fee charged to your workers</span>
                  <Badge tone="success">{rateCard.data?.worker_fees === "none" ? "₦0 always" : "₦0"}</Badge>
                </li>
                <li className="flex items-center justify-between gap-3">
                  <span>Bank transfer charges</span>
                  <Badge tone="success">We pay them</Badge>
                </li>
                <li className="flex items-center justify-between gap-3">
                  <span>Discount for funding your wallet</span>
                  <Badge tone="success">{formatBps(rateCard.data?.early_funding_rebate_bps ?? 2500)} off</Badge>
                </li>
              </ul>
            </Card>
          </div>

          <details className="card-surface rounded-xl border border-line bg-white p-5">
            <summary className="cursor-pointer text-base font-semibold text-dark">See how this bill is worked out</summary>
            <div className="mt-4">
              <div className="-mx-5"><DataTable
                label="How this bill is worked out"
                keyOf={(b) => b.key}
                rowClass={(b) => (b.key === "total" ? "bg-brand-soft" : "")}
                rows={[
                  ...data.tiers.map((t) => {
                    const line = data.payroll.lines.find((l) => l.from_kobo === t.from_kobo);
                    return {
                      key: String(t.from_kobo),
                      what: `${formatNaira(t.from_kobo)} – ${t.up_to_kobo ? formatNaira(t.up_to_kobo) : "and above"}`,
                      note: line ? `${formatNaira(line.amount_kobo)} paid in this band` : "",
                      rate: formatBps(t.rate_bps),
                      fee: line?.fee_kobo ?? 0,
                    };
                  }),
                  { key: "advances", what: "Early pay your workers collected", note: `${formatNaira(data.advances.volume_kobo)} · workers pay ₦0`, rate: formatBps(data.advances.rate_bps), fee: data.advances.fee_kobo },
                  ...((data.early_funding_rebate_kobo ?? 0) > 0
                    ? [{ key: "rebate", what: "25% off for funding your wallet", note: "", rate: "−25%", fee: -(data.early_funding_rebate_kobo ?? 0) }]
                    : []),
                  { key: "total", what: "Total", note: "", rate: "", fee: data.total_fee_kobo },
                ]}
                columns={[
                  {
                    head: "Salaries paid in this band",
                    phone: "title",
                    cell: (b) => (
                      <>
                        <span className={b.key === "total" ? "font-bold" : "font-medium"}>{b.what}</span>
                        {b.note && <span className="block text-sm text-body">{b.note}</span>}
                      </>
                    ),
                  },
                  { head: "Rate", cell: (b) => b.rate },
                  { head: "Fee", right: true, phone: "corner", cell: (b) => <span className={`font-bold text-dark ${b.key === "total" ? "text-lg" : ""}`}><Money kobo={b.fee} /></span> },
                ]}
              /></div>
              {data.next_tier && (
                <p className="mt-4 rounded-lg bg-brand-soft/60 p-3 text-sm text-ink">
                  Pay {formatNaira(data.next_tier.remaining_kobo)} more in salaries this month and the rate on everything after that drops to{" "}
                  <strong>{formatBps(data.next_tier.rate_bps)}</strong>.
                </p>
              )}
            </div>
          </details>
        </div>
      ) : null}
    </div>
  );
}

