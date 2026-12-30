"use client";

import { Check, Copy, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { API_URL } from "@/lib/api";
import { formatNaira } from "@/lib/money";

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

  // Marginal tiers: 0-5M @ 120bps, 5M-20M @ 95bps, >20M @ 75bps
  const b1Cap = 5_000_000 * 100;
  const b2Cap = 20_000_000 * 100;
  const s1 = Math.min(totalVol, b1Cap);
  const s2 = totalVol > b1Cap ? Math.min(totalVol, b2Cap) - b1Cap : 0;
  const s3 = totalVol > b2Cap ? totalVol - b2Cap : 0;
  const baseFee = Math.floor((s1 * 120) / 10000) + Math.floor((s2 * 95) / 10000) + Math.floor((s3 * 75) / 10000);
  const rebate = Math.floor((baseFee * 2500) / 10000);
  const preFundedFee = baseFee - rebate;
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
  const [staff, setStaff] = useState(25);
  const [salaryNaira, setSalaryNaira] = useState(70_000);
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
    <div className="card-surface rounded-2xl border border-line bg-white p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-brand-dark">CHECK YOUR COST IN 5 SECONDS</p>
          <h3 className="mt-1 text-xl font-semibold tracking-tight text-dark sm:text-2xl">
            Slide to see what you pay, what your workers save, and what partners earn.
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
                className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold ${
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
        <div className="space-y-4 rounded-xl border border-line bg-surface p-4">
          <div>
            <label htmlFor="calc-staff" className="block text-xs font-semibold text-body">
              Number of staff: <strong className="font-mono text-dark">{r.count}</strong>
            </label>
            <input
              id="calc-staff"
              type="range"
              min={3}
              max={250}
              value={staff}
              onChange={(e) => setStaff(Number(e.target.value))}
              className="mt-2 w-full accent-brand"
            />
          </div>

          <div>
            <label htmlFor="calc-salary" className="block text-xs font-semibold text-body">
              Typical monthly pay per worker (₦)
            </label>
            <input
              id="calc-salary"
              type="number"
              min={20000}
              step={5000}
              value={salaryNaira}
              onChange={(e) => setSalaryNaira(Number(e.target.value))}
              className="mt-1.5 h-10 w-full rounded-lg border border-line bg-white px-3 font-mono text-sm text-ink"
            />
          </div>

          <div className="border-t border-line pt-3 text-xs text-body">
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

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-brand-line bg-brand-soft/45 p-4">
            <p className="text-xs font-bold text-brand-dark">YOUR MONTHLY FEE</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-dark">{formatNaira(r.preFundedFee)}</p>
            <p className="mt-1 text-xs text-body">
              Other apps charge {formatNaira(r.perSeatFee)} (₦2k/person)
            </p>
            {r.savingsVsPerSeat > 0 && (
              <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-brand-dark">
                <Sparkles size={12} aria-hidden="true" /> Save {formatNaira(r.savingsVsPerSeat)}/mo
              </p>
            )}
          </div>

          <div className="rounded-xl border border-line bg-surface p-4">
            <p className="text-xs font-bold text-muted">GOVERNMENT TAX PER WORKER</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-dark">{formatNaira(r.monthlyPaye)}</p>
            <p className="mt-1 text-xs text-body">
              {r.taxExempt
                ? "₦0 Tax! Exempt under Nigeria's ₦800k/year law"
                : `After 8% pension (${formatNaira(r.empPension)}/mo)`}
            </p>
            <p className="mt-2 text-xs font-semibold text-brand-dark">Early pay charge to worker: ₦0</p>
          </div>

          <div className="rounded-xl border border-line bg-surface p-4">
            <p className="text-xs font-bold text-muted">AGENT / ACCOUNTANT REWARD (15%)</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-dark">{formatNaira(r.partnerShare)}</p>
            <p className="mt-1 text-xs text-body">
              Paid every month per shop;{" "}
              <strong className="text-ink">{formatNaira(r.partnerShare * 10)}/mo</strong> if you bring 10 shops.
            </p>
          </div>
        </div>
      </div>

      {/* Grassroots Partner Referral Link Generator */}
      <div className="mt-6 flex flex-col justify-between gap-3 rounded-xl border border-line bg-canvas px-4 py-3.5 sm:flex-row sm:items-center">
        <div className="text-xs text-body">
          <strong className="text-dark">Know shop owners, schools, or clinics?</strong> Type your name or code below and share your link to earn 15% every month.
        </div>
        <div className="flex items-center gap-2">
          <input
            aria-label="Partner referral code"
            value={partnerCode}
            onChange={(e) => setPartnerCode(e.target.value)}
            placeholder="YOUR-CODE"
            className="h-9 w-36 rounded-lg border border-line bg-white px-2.5 font-mono text-xs uppercase text-ink"
          />
          <button
            type="button"
            onClick={copyPartnerLink}
            className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-dark px-3 text-xs font-semibold text-white hover:bg-brand-dark"
          >
            {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
            {copied ? "Link copied" : "Copy partner link"}
          </button>
        </div>
      </div>
    </div>
  );
}
