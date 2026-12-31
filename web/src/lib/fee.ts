/** Payroll fee in whole kobo. Mirrors DefaultPayrollTiers and EarlyFundingRebateBps in internal/services/pricing.go. */
export const FEE_TIERS = [
  { from: 0, upTo: 5_000_000 * 100, bps: 120 },
  { from: 5_000_000 * 100, upTo: 20_000_000 * 100, bps: 95 },
  { from: 20_000_000 * 100, upTo: Infinity, bps: 75 },
] as const;

export function payrollFee(totalKobo: number) {
  const lines = FEE_TIERS.map((t) => {
    const amount = Math.max(0, Math.min(totalKobo, t.upTo) - t.from);
    return { ...t, amount, fee: Math.floor((amount * t.bps) / 10_000) };
  });
  const baseFee = lines.reduce((sum, l) => sum + l.fee, 0);
  const rebate = Math.floor((baseFee * 2500) / 10_000);
  return { lines, baseFee, rebate, preFundedFee: baseFee - rebate };
}
