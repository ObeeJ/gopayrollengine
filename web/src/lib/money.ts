// The API sends every amount as whole kobo (1 naira = 100 kobo). Never do
// float maths on these: convert only at the very last step, for display.
const naira = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  currencyDisplay: "narrowSymbol",
});

export function formatNaira(kobo: number): string {
  return naira.format(kobo / 100);
}

/**
 * Parse what a person types into whole kobo, using string maths only (no
 * floats, so ₦0.10 + ₦0.20 style drift cannot happen). Accepts "250,000",
 * "250000.5", " 1 200 ". Returns null for anything else, including negatives,
 * more than 2 decimals, or an amount too large to represent exactly.
 */
export function parseNairaToKobo(input: string): number | null {
  const s = input.replace(/[,\s]/g, "");
  const m = /^(\d{1,13})(?:\.(\d{1,2}))?$/.exec(s);
  if (!m) return null;
  const kobo = Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0") || "0");
  return Number.isSafeInteger(kobo) ? kobo : null;
}

export function koboToNairaInput(kobo: number): string {
  const whole = Math.trunc(kobo / 100);
  const frac = Math.abs(kobo % 100);
  return frac === 0 ? String(whole) : `${whole}.${String(frac).padStart(2, "0")}`;
}

/** 350 bps -> "3.5%" */
export const formatBps = (bps: number) => `${(bps / 100).toFixed(bps % 100 === 0 ? 0 : bps % 10 === 0 ? 1 : 2)}%`;
