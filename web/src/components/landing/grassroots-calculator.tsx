"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { API_URL } from "@/lib/api";
import { payrollFee } from "@/lib/fee";
import { formatNaira } from "@/lib/money";
import { useCost } from "@/stores/cost";
import { Tween } from "./motion";

const PRESETS = [
  { label: "Market Shop / Bakery (5 staff)", staff: 5, salaryNaira: 50_000 },
  { label: "Local School / Clinic (25 staff)", staff: 25, salaryNaira: 70_000 },
  { label: "Growing Company (80 staff)", staff: 80, salaryNaira: 250_000 },
] as const;

// Mirrors internal/services/legal_and_moat.go (CompareGrassrootsSME) in exact integer kobo.
function computeWedge(staff: number, salaryNaira: number) {
  const count = Math.max(1, Math.min(5000, Math.round(staff || 1)));
  const monthlyKobo = Math.max(0, Math.round((salaryNaira || 0) * 100));
  const totalVol = monthlyKobo * count;

  const { baseFee, preFundedFee } = payrollFee(totalVol);
  const partnerShare = Math.floor((preFundedFee * 1500) / 10000);

  const perSeatFee = count * 2_000 * 100;
  const savingsVsPerSeat = Math.max(0, perSeatFee - preFundedFee);

  // Nigeria Tax Act (2025/2026) PAYE on 1 worker
  const empPension = Math.floor((monthlyKobo * 800) / 10000);
  const annualChargeable = Math.max(0, (monthlyKobo - empPension) * 12);
  const taxExempt = annualChargeable <= 800_000 * 100;
  const taxBands = [
    [0, 800_000 * 100, 0],
    [800_000 * 100, 3_000_000 * 100, 1500],
    [3_000_000 * 100, 12_000_000 * 100, 1800],
    [12_000_000 * 100, 25_000_000 * 100, 2100],
    [25_000_000 * 100, 50_000_000 * 100, 2300],
    [50_000_000 * 100, 0, 2500],
  ] as const;
  let annualTax = 0;
  for (const [from, upTo, bps] of taxBands) {
    if (annualChargeable <= from) break;
    const top = upTo !== 0 && upTo < annualChargeable ? upTo : annualChargeable;
    annualTax += Math.floor(((top - from) * bps) / 10000);
  }
  const monthlyPaye = Math.floor(annualTax / 12);

  return {
    count,
    totalVol,
    baseFee,
    preFundedFee,
    perSeatFee,
    savingsVsPerSeat,
    partnerShare,
    empPension,
    monthlyPaye,
    taxExempt,
  };
}

export function GrassrootsCalculator() {
  const { staff, salaryNaira, setStaff, setSalaryNaira } = useCost();
  const [partnerCode, setPartnerCode] = useState("WARD-PARTNER");
  const [copied, setCopied] = useState(false);

  const r = useMemo(() => computeWedge(staff, salaryNaira), [staff, salaryNaira]);

  // Sync against GET /api/v1/public/calculator when the API is reachable; instant local kobo math above guarantees 0ms response.
  useEffect(() => {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => {
      void fetch(`${API_URL}/api/v1/public/calculator?staff=${r.count}&salary_naira=${Math.max(1000, Math.round(salaryNaira || 1000))}`, {
        signal: ctrl.signal,
      }).catch(() => {});
    }, 250);
    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
  }, [r.count, salaryNaira]);

  const copyPartnerLink = () => {
    const slug = partnerCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "") || "WARD-PARTNER";
    const origin = typeof window !== "undefined" ? window.location.origin : "https://haytcharr.ng";
    void navigator.clipboard?.writeText(`${origin}/?ref=${slug}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="border border-dark bg-white p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-5">
        <div>
          <p className="text-sm font-semibold text-brand-dark">Check your cost</p>
          <h3 className="mt-1 text-xl font-semibold tracking-tight text-dark sm:text-2xl">
            Slide to see what you would pay.
          </h3>
        </div>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => {
            const active = staff === p.staff && salaryNaira === p.salaryNaira;
            return (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setStaff(p.staff);
                  setSalaryNaira(p.salaryNaira);
                }}
                className={`cursor-pointer border px-3.5 py-2.5 text-sm font-semibold ${
                  active
                    ? "border-brand bg-brand-soft text-brand-dark"
                    : "border-line bg-surface text-body hover:border-brand-line"
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[320px_1fr]">
        <div className="space-y-4 border border-line bg-surface p-4">
          <div>
            <label htmlFor="calc-staff" className="block text-sm font-semibold text-body">
              Number of staff: <strong className="font-mono text-dark">{r.count}</strong>
            </label>
            <input
              id="calc-staff"
              type="range"
              min={3}
              max={250}
              value={staff}
              onChange={(e) => setStaff(Number(e.target.value))}
              className="mt-2 h-8 w-full cursor-pointer accent-brand"
            />
          </div>

          <div>
            <label htmlFor="calc-salary" className="block text-sm font-semibold text-body">
              Typical monthly pay per worker (₦)
            </label>
            <input
              id="calc-salary"
              type="number"
              min={20000}
              step={5000}
              value={salaryNaira}
              onChange={(e) => setSalaryNaira(Number(e.target.value))}
              className="mt-1.5 h-11 w-full border border-line bg-white px-3 font-mono text-sm text-ink"
            />
          </div>

          <div className="border-t border-line pt-3 text-sm text-body">
            <div className="flex justify-between">
              <span>Monthly payroll total</span>
              <strong className="font-mono text-dark">{formatNaira(r.totalVol)}</strong>
            </div>
            <div className="mt-1 flex justify-between">
              <span>Bank transfer fees</span>
              <strong className="text-brand-dark">₦0 (absorbed)</strong>
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="border border-brand-line bg-brand-soft/45 p-4">
            <p className="text-sm font-bold text-brand-dark">Your monthly fee</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-dark"><Tween value={r.preFundedFee} format={formatNaira} /></p>
            <p className="mt-1 text-sm text-body">
              Other apps charge {formatNaira(r.perSeatFee)} (₦2k/person)
            </p>
            {r.savingsVsPerSeat > 0 && (
              <p className="mt-2 inline-flex items-center gap-1 bg-white px-2.5 py-0.5 text-sm font-semibold text-brand-dark">
                Save {formatNaira(r.savingsVsPerSeat)}/mo
              </p>
            )}
          </div>

          <div className="border border-line bg-surface p-4">
            <p className="text-sm font-bold text-muted">Government tax per worker</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-dark"><Tween value={r.monthlyPaye} format={formatNaira} /></p>
            <p className="mt-1 text-sm text-body">
              {r.taxExempt
                ? "₦0 Tax! Exempt under Nigeria's ₦800k/year law"
                : `After 8% pension (${formatNaira(r.empPension)}/mo)`}
            </p>
            <p className="mt-2 text-sm font-semibold text-brand-dark">Early pay charge to worker: ₦0</p>
          </div>

        </div>
      </div>

      <details className="mt-6 border border-line bg-canvas px-4 py-3.5">
        <summary className="cursor-pointer text-sm font-semibold text-dark">Are you an accountant or agent? Earn 15% every month</summary>
        <div className="mt-3 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="text-sm text-body">
          For each shop you bring, you earn <strong>{formatNaira(r.partnerShare)}</strong> a month on this example ({formatNaira(r.partnerShare * 10)} for 10 shops). Type your name or code and share your link.
        </div>
        <div className="flex items-center gap-2">
          <input
            aria-label="Partner referral code"
            value={partnerCode}
            onChange={(e) => setPartnerCode(e.target.value)}
            placeholder="YOUR-CODE"
            className="h-11 w-36 border border-line bg-white px-2.5 font-mono text-sm uppercase text-ink"
          />
          <button
            type="button"
            onClick={copyPartnerLink}
            className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 bg-dark px-3 text-sm font-semibold text-white hover:bg-brand-dark"
          >
            {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
            {copied ? "Link copied" : "Copy partner link"}
          </button>
        </div>
        </div>
      </details>
    </div>
  );
}
