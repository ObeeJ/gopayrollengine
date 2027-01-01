"use client";

import { Money } from "@/components/ui/money";
import { CountUp } from "@/components/ui/motion";
import { Stat } from "@/components/ui/stat";
import { Banknote, HandCoins, Users } from "lucide-react";
import Link from "next/link";
import { Card, InlineError } from "@/components/ui/card";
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

  const attention: { text: string; action: string; href: string }[] = [];
  if (s && s.failed_items > 0)
    attention.push({
      text: `${s.failed_items} ${s.failed_items === 1 ? "payment" : "payments"} failed`,
      action: "Fix it",
      href: "/payroll",
    });
  if (s?.stuck) attention.push({ text: "A payment has been with the bank too long", action: "Check it", href: "/payroll" });
  const pendingSheets = timesheets.data?.total ?? 0;
  if (pendingSheets > 0)
    attention.push({
      text: `${pendingSheets} ${pendingSheets === 1 ? "timesheet is" : "timesheets are"} waiting for you`,
      action: "Review",
      href: "/payroll",
    });

  const failedLoad = payrolls.isError || employees.isError;

  const steps = [
    { title: "Add your workers", body: "Type them in one by one, or upload your Excel list.", cta: "Add workers", href: "/staff", done: activeCount > 0 },
    { title: "Open your salary wallet", body: "A bank account just for salaries. The money you put in pays your team.", cta: "Open wallet", href: "/policy", done: !!funding.data?.account },
    { title: "Turn on the safe rules", body: "One button keeps early pay within the legal limit and gives you 25% off our fee.", cta: "Turn on", href: "/policy", done: !!legal.data?.all_clear },
    { title: "Pay your first salaries", body: "One click sends every worker's pay to their bank.", cta: "Pay salaries", href: "/payroll?run=1", done: !!latest },
  ];
  const doneCount = steps.filter((st) => st.done).length;
  const next = steps.find((st) => !st.done);
  const ready = !employees.isPending && !funding.isPending && !payrolls.isPending && !legal.isPending;

  return (
    <div className="max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-dark md:text-4xl">Home</h1>
          <p className="mt-1.5 text-base text-body">Your workers, your salary wallet, and who has been paid.</p>
        </div>
        <Link href="/payroll?run=1" className="flex h-11 items-center rounded-lg bg-brand-dark px-5 text-sm font-bold text-white springy hover:bg-dark">
          Pay salaries now
        </Link>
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

      {ready && next && (
        <section className="mt-5 rounded-xl border border-brand-line bg-brand-soft/40 p-5 sm:p-6">
          <p className="text-sm font-semibold text-brand-dark">
            Next step · {doneCount} of {steps.length} done
          </p>
          <h2 className="mt-1 text-xl font-bold text-dark">{next.title}</h2>
          <p className="mt-1 max-w-xl text-sm text-body">{next.body}</p>
          <Link href={next.href} className="mt-4 inline-flex h-11 items-center rounded-lg bg-brand-dark px-5 text-sm font-bold text-white springy hover:bg-dark">
            {next.cta}
          </Link>
        </section>
      )}

      {attention.length > 0 && (
        <Card title="Needs your attention" className="mt-5">
          <ul className="divide-y divide-line/70">
            {attention.map((a) => (
              <li key={a.text} className="flex items-center justify-between gap-3 py-3 text-sm text-ink">
                {a.text}
                <Link href={a.href} className="font-semibold text-brand underline">
                  {a.action}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Stat
          icon={Users}
          label="Workers"
          loading={employees.isPending && workforce.isPending}
          value={<CountUp value={activeCount} />}
          note={`${monthly} monthly · ${hourly} hourly`}
        />
        <Stat
          icon={Banknote}
          label={latest ? `${periodLabel(latest.period)} salaries` : "Latest salaries"}
          loading={payrolls.isPending}
          strong={!!s}
          value={s ? <Money count kobo={s.paid_kobo} /> : "—"}
          meter={latest && s ? { value: s.paid_kobo, max: latest.total_amount, label: "Salaries paid so far" } : undefined}
          note={
            latest && s
              ? `paid of ${formatNaira(latest.total_amount)}${waitingItems ? ` · ${waitingItems} waiting` : ""}`
              : "No payroll has been run yet"
          }
        />
        <Stat
          icon={HandCoins}
          label="Salary wallet"
          loading={funding.isPending}
          value={funding.data?.account ? funding.data.account.bank_name : "Not set up"}
          note={funding.data?.account ? `${funding.data.account.account_name} · ${funding.data.account.account_number}` : "Open yours under Rules & Wallet"}
        />
      </div>
    </div>
  );
}
