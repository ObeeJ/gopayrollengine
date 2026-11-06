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
  return (
    <div role="tablist" aria-label={label} className="inline-flex w-full rounded-lg border border-line bg-white/70 p-1 text-sm font-semibold sm:w-auto">
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          type="button"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={`h-9 flex-1 cursor-pointer rounded-md px-4 sm:flex-none ${
            value === t.id ? "bg-white text-ink shadow-sm ring-1 ring-brand-line" : "text-muted hover:text-ink"
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
