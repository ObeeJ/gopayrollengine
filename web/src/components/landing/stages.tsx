"use client";

import { ArrowRight, BarChart3, Building2, Check, CreditCard, FileSpreadsheet, Home, Receipt, UserCircle } from "lucide-react";
import { useId, useState } from "react";
import { Logo } from "@/components/ui/logo";
import { Glow, Tween, useSeen, useSteps } from "@/components/ui/motion";

/*
  Product scenes for the landing page. Everything here is example data, labelled as such on the page.
  One worked example runs through all of them: 25 workers at ₦70,000 = ₦1,750,000, with ₦25,000 already
  collected early, so ₦1,725,000 is left to send.
*/
const WORKERS = [
  ["Amaka Obi", "Cashier", "₦0", "₦70,000"],
  ["Tunde Bello", "Driver", "₦10,000", "₦60,000"],
  ["Halima Sani", "Teacher", "₦0", "₦70,000"],
  ["Chidi Eze", "Tailor", "₦15,000", "₦55,000"],
  ["Ngozi Udo", "Nurse", "₦0", "₦70,000"],
  ["Musa Garba", "Security", "₦0", "₦70,000"],
  ["Bisi Alabi", "Cook", "₦0", "₦70,000"],
] as const;

const MENU = [
  ["Home", Home],
  ["Pay Salaries", CreditCard],
  ["Staff", UserCircle],
  ["Rules & Wallet", Building2],
  ["Reports", BarChart3],
  ["My Bill", Receipt],
] as const;

const naira = (n: number) => `₦${Math.round(n).toLocaleString("en-NG")}`;

const ACTION = "springy group mt-4 flex h-12 w-full cursor-pointer items-center justify-center gap-2 bg-dark font-medium text-white hover:bg-brand-dark disabled:cursor-default disabled:bg-brand-soft disabled:text-brand-dark";

function PaidTick() {
  return (
    <span className="tick inline-flex items-center gap-1.5 font-medium text-dark">
      <Check size={15} strokeWidth={3} className="text-brand-dark" aria-hidden="true" />
      Paid
    </span>
  );
}

const FLOAT = "border border-dark/20 bg-white shadow-[0_4px_12px_rgb(8_47_73/0.12)]";
const GRAIN = "bg-[image:var(--grain)] bg-[length:220px_220px]";

function Line({ label, value, strong = false }: { label: string; value: React.ReactNode; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-4 py-2.5">
      <dt className="text-body">{label}</dt>
      <dd className={`whitespace-nowrap tabular-nums text-dark ${strong ? "font-semibold" : ""}`}>{value}</dd>
    </div>
  );
}

/** A working demo: press the button and the salaries go out one by one. */
export function PayrollStage() {
  const [sending, setSending] = useState(false);
  const [paid, setPaid] = useSteps(sending, 25, 110);
  const done = paid === 25;
  return (
    <Glow className="grain overflow-hidden border-t border-dark bg-linear-to-br from-dark via-brand-dark to-brand-line px-4 pt-10 sm:px-10 sm:pt-[72px] lg:px-24">
      <div className="relative z-10 mx-auto max-w-[1200px] bg-white text-sm lg:grid lg:h-[474px] lg:grid-cols-[208px_1fr]">
        <div className="hidden border-r border-line lg:block">
          <div className="flex h-14 items-center border-b border-line px-4">
            <Logo />
          </div>
          <ul className="space-y-1 p-2 pt-4">
            {MENU.map(([label, Icon]) => (
              <li
                key={label}
                className={`flex h-9 items-center gap-2.5 px-3 ${label === "Pay Salaries" ? "bg-brand-soft font-medium text-brand-dark" : "text-body"}`}
              >
                <Icon size={16} aria-hidden="true" />
                {label}
              </li>
            ))}
          </ul>
        </div>
        <div className="relative">
          <div className="flex h-14 items-center justify-between border-b border-line px-4 sm:px-6">
            <p className="text-lg font-medium tracking-tight text-dark">January salaries</p>
            <p className="text-body">25 workers</p>
          </div>
          <table className="hidden w-full text-left sm:table">
            <thead>
              <tr className="border-b border-line text-muted">
                <th className="py-3 pl-6 font-normal">Name</th>
                <th className="font-normal">Job</th>
                <th className="font-normal">Collected early</th>
                <th className="font-normal">Left to pay</th>
                <th className="w-[26%]" aria-label="Payment panel" />
              </tr>
            </thead>
            <tbody>
              {WORKERS.map(([name, job, early, left], i) => (
                <tr key={name} className={`border-b border-line transition-colors duration-500 ${paid > i ? "bg-brand-soft/60" : "hover:bg-canvas"}`}>
                  <td className="py-4 pl-6 font-medium text-dark">{name}</td>
                  <td className="text-body">{job}</td>
                  <td className="tabular-nums text-body">{early}</td>
                  <td className="tabular-nums text-dark">{paid > i ? <PaidTick /> : left}</td>
                  <td />
                </tr>
              ))}
            </tbody>
          </table>
          <div className={`p-5 sm:absolute sm:right-6 sm:top-24 sm:w-[300px] ${FLOAT} max-sm:border-0 max-sm:shadow-none`}>
            <p className="text-base font-medium text-dark">Pay 25 workers</p>
            <dl className="mt-3 divide-y divide-line border-y border-line">
              <Line label="Salaries" value="₦1,750,000" />
              <Line label="Collected early" value="−₦25,000" />
              <Line label="To send now" value="₦1,725,000" strong />
            </dl>
            <div className="mt-4 h-1.5 overflow-hidden bg-line">
              <div className="h-full origin-left bg-brand transition-transform duration-200" style={{ transform: `scaleX(${paid / 25})` }} />
            </div>
            <button
              type="button"
              disabled={sending && !done}
              onClick={() => {
                setPaid(0);
                setSending(!done);
              }}
              className={`${ACTION} ${sending ? "" : "nudge"}`}
            >
              {done ? "Play again" : sending ? `Paying ${paid} of 25` : "Confirm and send"}
              {!sending && <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" aria-hidden="true" />}
            </button>
            <p className="mt-3 text-center text-muted" role="status">
              {done ? "All 25 workers paid" : sending ? "Sending to their banks" : "Try it. No real money moves."}
            </p>
          </div>
        </div>
      </div>
    </Glow>
  );
}

const STAGE = `relative overflow-hidden border border-brand-dark/30 px-4 py-10 text-sm sm:px-12 sm:py-16 lg:min-h-[460px] lg:px-24 ${GRAIN}`;

export function AddStage() {
  const [ref, seen] = useSeen<HTMLDivElement>(0.35);
  const [rows] = useSteps(seen, 6, 170);
  const [added, setAdded] = useState(false);
  return (
    <div ref={ref} className={`${STAGE} bg-brand-line`}>
      <div className="grid items-center gap-8 md:grid-cols-[1.2fr_1fr] md:gap-16">
        <table className="w-full text-left text-dark max-md:hidden">
          <thead>
            <tr className="border border-dark/20">
              {["Name", "Job", "Monthly pay"].map((h) => (
                <th key={h} className="border-r border-dark/20 px-3 py-3 font-normal text-body">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {WORKERS.slice(0, 6).map(([name, job], i) => (
              <tr key={name} className={`border border-dark/20 transition-[opacity,translate,background-color] duration-500 ${rows > i ? "" : "-translate-x-6 opacity-0"} ${added ? "bg-white" : "hover:bg-white/50"}`}>
                <td className="border-r border-dark/20 px-3 py-3">{name}</td>
                <td className="border-r border-dark/20 px-3 py-3">{job}</td>
                <td className="px-3 py-3 tabular-nums">70,000</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className={`p-6 ${FLOAT}`}>
          <p className="flex items-center gap-2.5 text-base font-medium text-dark">
            <FileSpreadsheet size={18} strokeWidth={1.5} aria-hidden="true" />
            staff-list.csv
          </p>
          <dl className="mt-4 divide-y divide-line border-y border-line">
            <Line label="Workers found" value={<Tween value={seen ? 25 : 0} format={String} ms={1100} />} />
            <Line label="Bank details filled in" value={<Tween value={seen ? 25 : 0} format={String} ms={1500} />} />
            <Line label="Need fixing" value="0" />
          </dl>
          <button type="button" aria-pressed={added} onClick={() => setAdded(!added)} className={ACTION}>
            {added ? <Check size={16} className="pop" aria-hidden="true" /> : null}
            {added ? "25 workers added" : "Add 25 workers"}
          </button>
        </div>
      </div>
    </div>
  );
}

/** One third of a ₦70,000 salary, rounded down to a clean ₦500: the most the law lets a worker collect early. */
const EARLY_MAX = 23_000;

export function EarlyStage() {
  const id = useId();
  const [amount, setAmount] = useState(10_000);
  const [sent, setSent] = useState(false);
  return (
    <div className={`${STAGE} bg-brand-soft`}>
      <div className="mx-auto grid max-w-[1000px] items-center md:grid-cols-[1fr_56px_1.25fr_56px_1fr]">
        <div className="border border-dark/20 bg-white p-5">
          <p className="text-body">Earned by the 15th</p>
          <p className="mt-1 text-2xl font-medium tabular-nums tracking-tight text-dark">₦35,000</p>
          <p className="mt-1 text-body">Half of the month worked</p>
        </div>
        <Connector />
        <div className={`p-6 ${FLOAT}`}>
          <label htmlFor={id} className="block text-base font-medium text-dark">Collect some of your pay</label>
          <p className="mt-4 border border-dark px-4 py-3 text-2xl font-medium tabular-nums tracking-tight text-dark">{naira(amount)}</p>
          <input
            id={id}
            type="range"
            min={1000}
            max={EARLY_MAX}
            step={500}
            value={amount}
            aria-valuetext={naira(amount)}
            onChange={(e) => {
              setAmount(Number(e.target.value));
              setSent(false);
            }}
            className="fee-range fee-range-light mt-3 w-full"
            style={{ "--fill": `${((amount - 1000) / (EARLY_MAX - 1000)) * 100}%` } as React.CSSProperties}
          />
          <dl className="mt-4 divide-y divide-line border-y border-line">
            <Line label="Fee" value="₦0" />
            <Line label="Interest" value="₦0" />
          </dl>
          <button type="button" aria-pressed={sent} onClick={() => setSent(!sent)} className={ACTION}>
            {sent ? <Check size={16} className="pop" aria-hidden="true" /> : null}
            {sent ? `${naira(amount)} sent` : "Send to my bank"}
          </button>
        </div>
        <Connector />
        <div className="border border-dark/20 bg-white p-5">
          <p className="text-body">Left for payday</p>
          <p className="mt-1 text-2xl font-medium tabular-nums tracking-tight text-dark"><Tween value={70_000 - amount} format={naira} ms={250} /></p>
          <p className="mt-1 text-body">From a ₦70,000 salary</p>
        </div>
      </div>
    </div>
  );
}

function Connector() {
  return (
    <div className="relative mx-auto h-8 w-px bg-dark md:h-px md:w-full" aria-hidden="true">
      <span className="absolute -left-[2px] -top-[2px] h-[5px] w-[5px] border border-dark bg-white" />
      <span className="absolute -bottom-[2px] -right-[2px] h-[5px] w-[5px] rounded-full bg-dark" />
      <span className="travel absolute h-[9px] w-[9px] rounded-full bg-brand" />
    </div>
  );
}
