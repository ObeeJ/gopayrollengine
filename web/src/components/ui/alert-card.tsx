import { LogoMark } from "./logo";

const naira = (n: number) => `₦${n.toLocaleString("en-NG")}`;

/** What the worker sees: a bank credit alert on their phone. */
export function AlertCard({ name, pay, ping = false, white = false }: { name: string; pay: number; ping?: boolean; white?: boolean }) {
  return (
    <div className={`flex items-center gap-3 rounded-2xl ${white ? "bg-white" : "bg-brand-soft"} px-4 py-2.5 text-dark shadow-[0_12px_28px_-10px_rgb(8_47_73/0.4)] ${ping ? "card-ping" : ""}`}>
      <LogoMark className="h-5 w-5 shrink-0" />
      <p className="min-w-0 flex-1 text-sm text-body">
        {name}&apos;s credit alert
        <span className="flex items-center gap-2 text-lg font-bold leading-tight tabular-nums text-dark">
          <span className="h-2 w-2 rounded-full bg-accent" />+{naira(pay)}
        </span>
      </p>
    </div>
  );
}
