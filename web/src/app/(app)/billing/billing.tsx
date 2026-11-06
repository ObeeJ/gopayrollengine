"use client";

import { Card, InlineError, Skeleton } from "@/components/ui/card";
import { CountUp } from "@/components/ui/motion";
import { PageHeader } from "@/components/ui/page";
import { useBillingStatement } from "@/hooks/queries";
import { formatBps, formatNaira } from "@/lib/money";

function monthLabel(m: string) {
  const [y, mo] = m.split("-").map(Number);
  return new Date(Date.UTC(y, mo - 1, 1)).toLocaleString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}

export function Billing() {
  const { data, isPending, isError, refetch } = useBillingStatement();
  return (
    <div className="max-w-4xl">
      <PageHeader eyebrow="Your plan" title="Billing" subtitle="A few percent of the salaries we move for you. Bank transfer charges are on us, and your staff never pay a fee." />
      {isError && <div className="mt-5"><InlineError message="We couldn't load your billing." onRetry={() => void refetch()} /></div>}
      {isPending ? (
        <Skeleton className="mt-6 h-64 w-full" />
      ) : data ? (
        <div className="mt-6 space-y-4 [&>*]:rise">
          <div className="grid gap-4 sm:grid-cols-3">
            <Tile label={`${monthLabel(data.month)} so far`} value={<CountUp value={data.total_fee_kobo} format={(n) => formatNaira(Math.round(n))} />} note="Your fee this month" />
            <Tile label="Salaries paid" value={formatNaira(data.payroll.volume_kobo)} note={`${data.payroll.payouts} payouts · ${formatBps(data.payroll.effective_bps)} effective`} />
            <Tile label="Bank charges we covered" value={formatNaira(data.transfer_fees_absorbed_kobo)} note="Not added to your bill" />
          </div>

          <Card title="How this month adds up">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line/70 text-xs uppercase tracking-wide text-muted">
                <tr><th className="py-2 font-semibold">Salary paid in this band</th><th className="py-2 font-semibold">Rate</th><th className="py-2 text-right font-semibold">Fee</th></tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {data.tiers.map((t, i) => {
                  const line = data.payroll.lines.find((l) => l.from_kobo === t.from_kobo);
                  return (
                    <tr key={i} className={line ? "" : "text-muted"}>
                      <td className="py-3">{formatNaira(t.from_kobo)} – {t.up_to_kobo ? formatNaira(t.up_to_kobo) : "and above"}{line && <span className="block text-xs text-body">{formatNaira(line.amount_kobo)} paid in this band</span>}</td>
                      <td className="py-3">{formatBps(t.rate_bps)}</td>
                      <td className="py-3 text-right font-semibold text-ink">{formatNaira(line?.fee_kobo ?? 0)}</td>
                    </tr>
                  );
                })}
                <tr><td className="py-3">Earned-wage advances funded<span className="block text-xs text-body">{formatNaira(data.advances.volume_kobo)} advanced · billed to you, never to staff</span></td><td className="py-3">{formatBps(data.advances.rate_bps)}</td><td className="py-3 text-right font-semibold text-ink">{formatNaira(data.advances.fee_kobo)}</td></tr>
                <tr className="border-t-2 border-line"><td className="py-3 font-bold text-ink" colSpan={2}>Total</td><td className="py-3 text-right text-lg font-bold text-ink">{formatNaira(data.total_fee_kobo)}</td></tr>
              </tbody>
            </table>
            {data.next_tier && (
              <p className="mt-4 rounded-lg bg-brand-soft/60 p-3 text-sm text-ink">
                Pay {formatNaira(data.next_tier.remaining_kobo)} more in salaries this month and the rate on everything after that drops to <strong>{formatBps(data.next_tier.rate_bps)}</strong>.
              </p>
            )}
          </Card>

          <ul className="space-y-1 text-xs text-muted">{data.notes.map((n) => <li key={n}>{n}</li>)}</ul>
        </div>
      ) : null}
    </div>
  );
}

function Tile({ label, value, note }: { label: string; value: React.ReactNode; note: string }) {
  return (
    <div className="lift rounded-2xl border border-line/70 bg-white p-5 shadow-sm">
      <p className="text-sm font-semibold text-body">{label}</p>
      <p className="mt-2 text-3xl font-bold tracking-tight text-ink">{value}</p>
      <p className="mt-2 text-sm text-body">{note}</p>
    </div>
  );
}
