import { Skeleton } from "./card";

type IconType = React.ComponentType<{ size?: number; className?: string; "aria-hidden"?: "true" }>;

/** One figure with its name and a short note. The same box on every dashboard. */
export function Stat({
  label,
  value,
  note,
  icon: Icon,
  loading = false,
  strong = false,
  small = false,
  meter,
}: {
  label: string;
  value: React.ReactNode;
  note?: React.ReactNode;
  icon?: IconType;
  loading?: boolean;
  /** the one figure on the page that matters most */
  strong?: boolean;
  small?: boolean;
  meter?: { value: number; max: number; label: string };
}) {
  return (
    <div className={`card-surface lift min-w-0 rounded-xl border ${small ? "p-4" : "p-5"} ${strong ? "border-dark bg-dark text-white" : "border-line bg-white text-dark"}`}>
      <p className={`flex items-center gap-2 text-sm font-medium ${strong ? "text-brand-line" : "text-body"}`}>
        {Icon && <Icon size={18} className={`shrink-0 ${strong ? "text-brand-line" : "text-brand-dark"}`} aria-hidden="true" />}
        {label}
      </p>
      {loading ? (
        <Skeleton className="mt-3 h-9 w-32" />
      ) : (
        <p className={`figure mt-2 font-bold tracking-tight ${small ? "text-xl" : "text-3xl xl:text-4xl"}`}>{value}</p>
      )}
      {!loading && meter && <Meter {...meter} className="mt-3" />}
      {note && <p className={`mt-2 text-sm ${strong ? "text-brand-line" : "text-body"}`}>{note}</p>}
    </div>
  );
}

/** A bar that springs to how far along something is, e.g. how many people have been paid. */
export function Meter({ value, max, label, className = "" }: { value: number; max: number; label: string; className?: string }) {
  const part = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(part * 100)} className={`h-2 overflow-hidden bg-brand-line/60 ${className}`}>
      <div className="meter h-full origin-left bg-brand" style={{ transform: `scaleX(${part})` }} />
    </div>
  );
}
