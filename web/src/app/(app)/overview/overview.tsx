"use client";

import { Banknote, CheckCircle2, Coins, HandCoins } from "lucide-react";
import Link from "next/link";
import { Donut } from "@/components/app/donut";
import { Card, InlineError, Skeleton } from "@/components/ui/card";
import {
  useEmployees,
  useFunding,
  useLegalPosture,
  usePayrolls,
  usePendingTimeEntries,
  useWorkforce,
} from "@/hooks/queries";
import { periodLabel } from "@/lib/format";
import { formatNaira } from "@/lib/money";

function StatCard({
  icon: Icon,
  label,
  value,
  note,
  loading,
  delay = 0,
}: {
  icon: typeof Banknote;
  label: string;
  value: string;
  note: string;
  loading: boolean;
  delay?: number;
}) {
  return (
    <section className="card-surface lift rise rounded-xl border border-line bg-white p-5" style={{ "--d": `${delay}ms` } as React.CSSProperties}>
      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-soft text-brand">
        <Icon size={18} aria-hidden="true" />
      </div>
      <p className="mt-4 text-sm font-medium text-body">{label}</p>
      {loading ? (
        <Skeleton className="mt-2 h-8 w-40" />
      ) : (
        <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums text-dark sm:text-3xl">{value}</p>
      )}
      <p className="mt-2.5 font-mono text-xs text-muted">{loading ? " " : note}</p>
    </section>
  );
}

export function Overview() {
  const employees = useEmployees(1, 100);
  const payrolls = usePayrolls(1);
  const funding = useFunding();
  const workforce = useWorkforce();
  const timesheets = usePendingTimeEntries();
  const legal = useLegalPosture();

  const latest = payrolls.data?.data[0];
  const staff = employees.data?.data ?? [];
  const hourly = staff.filter((e) => e.wage_type === "hourly").length;
  const monthly = staff.length - hourly;
  const activeCount = workforce.data?.active_employees ?? employees.data?.total ?? 0;

  const s = latest?.summary;
  const waitingItems = s ? s.processing_items + s.pending_items : 0;
  const waitingKobo = latest && s ? Math.max(0, latest.total_amount - s.paid_kobo - s.failed_kobo) : 0;

  const attention: { text: string; action: string; href: string; tone: string }[] = [];
  if (s && s.failed_items > 0)
    attention.push({
      text: `${s.failed_items} ${s.failed_items === 1 ? "payment" : "payments"} failed`,
      action: "Fix",
      href: "/payroll",
      tone: "text-danger",
    });
  if (s?.stuck)
    attention.push({ text: "A payment has been with the bank too long", action: "Resolve", href: "/payroll", tone: "text-amber" });
  const pendingSheets = timesheets.data?.total ?? 0;
  if (pendingSheets > 0)
    attention.push({
      text: `${pendingSheets} ${pendingSheets === 1 ? "timesheet" : "timesheets"} to review`,
      action: "Review",
      href: "/staff",
      tone: "text-ink",
    });

  const failedLoad = payrolls.isError || employees.isError;
  const setupSteps = [
    { label: "Add your workers (1-by-1 or Excel list)", done: activeCount > 0, href: "/staff" },
    { label: "Open your Salary Wallet (bank account)", done: !!funding.data?.account, href: "/policy" },
    { label: "Turn on Safe Rules & 25% Discount", done: !!legal.data?.all_clear, href: "/policy" },
    { label: "Pay salaries with one click", done: !!latest, href: "/payroll" },
  ];
  const completedSteps = setupSteps.filter((st) => st.done).length;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-dark">Overview</h1>
          <p className="mt-0.5 text-sm text-body">See your workers, your salary wallet, and who has been paid.</p>
        </div>
        <Link href="/payroll?run=1" className="flex h-10 items-center rounded-lg bg-brand px-4 text-sm font-bold text-white hover:bg-brand-dark">
          Run Payroll
        </Link>
      </div>

      {completedSteps < setupSteps.length && !employees.isPending && (
        <section className="card-surface mt-5 rounded-xl border border-brand-line bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-brand-dark">EASY START · {completedSteps} OF 4 DONE</p>
              <p className="mt-0.5 text-sm font-semibold text-dark">
                Follow these 4 simple steps to pay your staff and get 25% off our fee.
              </p>
            </div>
          </div>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {setupSteps.map((st, idx) => (
              <li key={st.label}>
                <Link
                  href={st.href}
                  className={`flex h-full items-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-medium ${
                    st.done
                      ? "border-line bg-surface text-muted line-through"
                      : "border-brand-line bg-brand-soft/45 text-dark hover:bg-brand-soft"
                  }`}
                >
                  <span className="shrink-0 font-bold text-brand-dark">Step {idx + 1}:</span>
                  <span>{st.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-5 inline-flex rounded-lg border border-line bg-white/70 p-1 text-sm font-semibold">
        <Link href="/insights" className="rounded-md bg-white px-3 py-1.5 shadow-sm ring-1 ring-brand-line">Next payday &amp; team health</Link>
        <Link href="/insights?tab=compliance" className="px-3 py-1.5 text-body hover:text-ink">Safety check</Link>
      </div>

      {failedLoad && (
        <div className="mt-5">
          <InlineError
            message="We couldn't load some of your figures."
            onRetry={() => {
              void employees.refetch();
              void payrolls.refetch();
            }}
          />
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard delay={0} icon={CheckCircle2} label="Active staff" loading={employees.isPending && workforce.isPending}
          value={activeCount.toLocaleString("en-NG")} note={`${hourly} hourly · ${monthly} monthly`} />
        <StatCard delay={80} icon={Banknote} label={latest ? `${periodLabel(latest.period)} payroll` : "Latest payroll"} loading={payrolls.isPending}
          value={s ? formatNaira(s.paid_kobo) : "—"}
          note={latest ? `paid of ${formatNaira(latest.total_amount)}` : "No payroll has been run yet"} />
        <StatCard delay={160} icon={HandCoins} label="Salary wallet" loading={funding.isPending}
          value={funding.data?.account ? funding.data.account.bank_name : "Not set up"}
          note={funding.data?.account ? `${funding.data.account.account_name} · ${funding.data.account.account_number}` : "Open yours under Policy & Funding"} />
        <StatCard delay={240} icon={Coins} label="Early pay taken" loading={funding.isPending}
          value={funding.data ? formatNaira(funding.data.exposure.minor) : "—"}
          note="Deducted automatically on payday" />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[1fr_420px]">
        <div className="space-y-4">
          <Card title={latest ? `${periodLabel(latest.period)} payroll` : "Latest payroll"}>
            {payrolls.isPending ? (
              <Skeleton className="h-52 w-full" />
            ) : !latest || !s ? (
              <p className="py-10 text-center text-body">Nothing to show yet. Run your first payroll to see how it went.</p>
            ) : (
              <div className="flex flex-col items-center gap-6 sm:flex-row">
                <Donut
                  slices={[
                    { value: s.paid_items, color: "#0284c7" },
                    { value: waitingItems, color: "#38bdf8" },
                    { value: s.failed_items, color: "#c62828" },
                  ]}
                />
                <ul className="space-y-2 text-sm text-body">
                  <li><Dot c="bg-brand" /> Paid {s.paid_items} · {formatNaira(s.paid_kobo)}</li>
                  <li><Dot c="bg-[#38bdf8]" /> Waiting {waitingItems} · {formatNaira(waitingKobo)}</li>
                  <li><Dot c="bg-danger" /> Failed {s.failed_items} · {formatNaira(s.failed_kobo)}</li>
                </ul>
              </div>
            )}
          </Card>

          <Card title="Needs your attention">
            {attention.length === 0 ? (
              <p className="py-4 text-body">Nothing needs your attention right now.</p>
            ) : (
              <ul className="divide-y divide-line/70 border-t border-line/70">
                {attention.map((a) => (
                  <li key={a.text} className="flex items-center justify-between py-5 text-sm text-ink">
                    {a.text}
                    <Link href={a.href} className={`font-semibold underline ${a.tone}`}>{a.action}</Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Card title="Recent activity">
          {/* The API has no activity feed yet; say so rather than invent rows. */}
          <p className="py-10 text-center text-sm text-body">
            Activity from your team will show here once the activity feed is switched on.
          </p>
        </Card>
      </div>
    </div>
  );
}

function Dot({ c }: { c: string }) {
  return <span className={`mr-2 inline-block h-2 w-2 rounded-full ${c}`} aria-hidden="true" />;
}
