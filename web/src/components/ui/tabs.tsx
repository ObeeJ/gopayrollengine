"use client";

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
  label: string;
}) {
  const at = Math.max(0, tabs.findIndex((t) => t.id === value));
  // Four or more tabs do not fit across a phone, so there they sit two by two.
  const wrap = tabs.length > 3;
  const spot = {
    "--w": `${100 / tabs.length}%`,
    "--x": `${at * 100}%`,
    "--h2": `${100 / Math.ceil(tabs.length / 2)}%`,
    "--x2": `${(at % 2) * 100}%`,
    "--y2": `${Math.floor(at / 2) * 100}%`,
  } as React.CSSProperties;
  return (
    <div role="tablist" aria-label={label} className="w-full overflow-hidden rounded-lg border border-line bg-white/70 p-1 text-sm font-semibold sm:inline-block sm:w-auto">
      <div className={`relative grid ${wrap ? "grid-cols-2 sm:auto-cols-fr sm:grid-flow-col sm:grid-cols-none" : "auto-cols-fr grid-flow-col"}`}>
      {/* one marker that springs across to the chosen tab */}
      <span
        aria-hidden="true"
        data-marker
        style={spot}
        className={`absolute left-0 top-0 rounded-md bg-brand-soft ring-1 ring-inset ring-brand-line transition-transform duration-700 ease-(--spring) ${
          wrap
            ? "h-(--h2) w-1/2 [transform:translate(var(--x2),var(--y2))] sm:h-full sm:w-(--w) sm:[transform:translateX(var(--x))]"
            : "h-full w-(--w) [transform:translateX(var(--x))]"
        }`}
      />
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          type="button"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={`relative min-h-11 cursor-pointer lg:min-h-9 rounded-md px-3 sm:px-4 ${
            value === t.id ? "text-ink" : "text-muted hover:text-ink"
          }`}
        >
          {t.label}
        </button>
      ))}
      </div>
    </div>
  );
}
