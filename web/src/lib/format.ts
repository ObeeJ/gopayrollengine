const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "2026-11" -> "November 2026" (the API uses YYYY-MM). Unknown shapes pass through. */
export function periodLabel(period: string): string {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(period);
  return m ? `${MONTHS[Number(m[2]) - 1]} ${m[1]}` : period;
}

/** The current month as the API's YYYY-MM, in Lagos time. */
export function currentPeriod(now = new Date()): string {
  const lagos = new Date(now.getTime() + 60 * 60 * 1000); // UTC+1, no DST
  return `${lagos.getUTCFullYear()}-${String(lagos.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

/**
 * The API only accepts E.164 phone numbers ("+2348123678973"). People type
 * Nigerian numbers the local way ("08123678973") or with 234 in front, so
 * convert those; return null for anything that is not a Nigerian mobile shape.
 */
export function normalizeNgPhone(input: string): string | null {
  const s = input.replace(/[\s()-]/g, "");
  const m = /^(?:\+?234|0)(\d{10})$/.exec(s);
  return m ? `+234${m[1]}` : null;
}
