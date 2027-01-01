"use client";

import { useId, useState } from "react";
import { FEE_TIERS, payrollFee } from "@/lib/fee";
import { formatNaira } from "@/lib/money";
import { useCost } from "@/stores/cost";
import { Tween } from "@/components/ui/motion";

const MIN = 100_000;
const MAX = 50_000_000;
const TIER_NAMES = ["First ₦5 million", "₦5 million to ₦20 million", "Above ₦20 million"];

// The slider runs on a log scale so a ₦300,000 shop and a ₦30 million company both get room to move.
const toSlider = (n: number) => (Math.log(Math.min(MAX, Math.max(MIN, n)) / MIN) / Math.log(MAX / MIN)) * 1000;
const fromSlider = (s: number) => {
  const raw = MIN * (MAX / MIN) ** (s / 1000);
  const step = raw < 1_000_000 ? 10_000 : raw < 10_000_000 ? 50_000 : 500_000;
  return Math.round(raw / step) * step;
};
const whole = (kobo: number) => formatNaira(Math.round(kobo / 100) * 100).replace(/\.00$/, "");

/** The whole price on one panel: drag the payroll, flip the discount, watch the fee and the rates respond. */
export function FeeExplorer() {
  const id = useId();
  const { staff, salaryNaira } = useCost();
  const team = staff * salaryNaira;
  // Starts from the team typed in above; dragging takes over until that team changes.
  const [drag, setDrag] = useState({ team, total: team });
  const total = drag.team === team ? drag.total : team;
  const [early, setEarly] = useState(true);

  const fee = payrollFee(total * 100);
  const due = early ? fee.preFundedFee : fee.baseFee;
  const perThousand = total > 0 ? due / 100 / (total / 1000) : 0;

  return (
    <div className="glow relative overflow-hidden bg-dark text-white">
      <div className="relative z-10 grid lg:grid-cols-[1.15fr_1fr]">
        <div className="p-5 sm:p-10 lg:p-14">
          <label htmlFor={`${id}-total`} className="flex flex-wrap items-baseline justify-between gap-x-4 text-base text-brand-line">
            Your total salaries this month
            <span className="text-2xl font-medium tabular-nums text-white">{whole(total * 100)}</span>
          </label>
          <input
            id={`${id}-total`}
            type="range"
            min={0}
            max={1000}
            value={toSlider(total)}
            step="any"
            aria-valuetext={whole(total * 100)}
            onChange={(e) => setDrag({ team, total: fromSlider(Number(e.target.value)) })}
            className="fee-range mt-4 w-full"
            style={{ "--fill": `${toSlider(total) / 10}%` } as React.CSSProperties}
          />

          <p className="mt-10 text-base text-brand-line">Your fee</p>
          <p className="mt-1 text-[56px] font-medium leading-none tracking-[-0.04em] tabular-nums sm:text-[88px] lg:text-[112px]">
            <Tween value={due} format={whole} />
          </p>
          <p className="mt-4 text-lg tabular-nums text-brand-line">₦{perThousand.toFixed(2)} for every ₦1,000 you pay out</p>

          <button
            type="button"
            role="switch"
            aria-checked={early}
            onClick={() => setEarly(!early)}
            className="mt-10 flex w-full cursor-pointer items-center justify-between gap-5 border border-white/30 p-4 text-left hover:border-white sm:max-w-[460px]"
          >
            <span>
              <span className="block text-base font-medium">Money in my wallet before payday</span>
              <span className="block text-sm text-brand-line">Takes 25% off the fee</span>
            </span>
            <span className={`relative h-7 w-12 shrink-0 rounded-full transition-colors duration-300 ${early ? "bg-brand" : "bg-white/25"}`} aria-hidden="true">
              <span className={`absolute left-1 top-1 h-5 w-5 rounded-full bg-white transition-transform duration-700 ease-(--spring) ${early ? "translate-x-5" : ""}`} />
            </span>
          </button>
        </div>

        <div className="flex flex-col justify-between gap-10 border-t border-white/20 p-5 sm:p-10 lg:border-l lg:border-t-0 lg:p-14">
          <div>
            <p className="text-lg font-medium">The rate drops as you grow</p>
            <ul className="mt-6 space-y-6">
              {fee.lines.map((line, i) => {
                const room = (Number.isFinite(line.upTo) ? line.upTo : MAX * 100) - line.from;
                return (
                  <li key={FEE_TIERS[i].bps} className={`transition-opacity duration-500 ${line.amount > 0 ? "" : "opacity-60"}`}>
                    <div className="flex justify-between gap-4 text-base">
                      <span>{TIER_NAMES[i]}</span>
                      <span className="font-medium tabular-nums">{(line.bps / 100).toFixed(2)}%</span>
                    </div>
                    <div className="mt-2 h-2.5 overflow-hidden bg-white/15">
                      <div
                        className="h-full w-full origin-left bg-brand-line transition-transform duration-500 ease-out"
                        style={{ transform: `scaleX(${Math.min(1, line.amount / room)})` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
          <dl className="divide-y divide-white/20 border-y border-white/20 text-base">
            {[
              ["Monthly subscription", "₦0"],
              ["Bank transfer charges", "₦0"],
              ["Early pay, for your workers", "₦0"],
              ["Early pay, for your business", "1% of what they collect"],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 py-3">
                <dt className="text-brand-line">{label}</dt>
                <dd className="text-right font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  );
}
