import { formatNaira } from "@/lib/money";
import { CountUp } from "./motion";

/** Big naira, small quiet kobo, so the amount that matters is read first. `count` rolls it up from zero. */
export function Money({ kobo, count = false }: { kobo: number; count?: boolean }) {
  const [naira, rest] = formatNaira(kobo).split(".");
  return (
    <span className="whitespace-nowrap tabular-nums">
      {count ? <CountUp value={Math.abs(kobo)} format={(n) => `${kobo < 0 ? "-" : ""}${formatNaira(Math.round(n)).split(".")[0]}`} /> : naira}
      {rest && <span className="text-[0.72em] font-medium opacity-60">.{rest}</span>}
    </span>
  );
}
