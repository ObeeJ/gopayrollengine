type Slice = { value: number; color: string };

// A ring chart drawn with stroke-dasharray so it needs no chart library.
export function Donut({ slices, size = 208 }: { slices: Slice[]; size?: number }) {
  const total = slices.reduce((n, s) => n + s.value, 0);
  const r = 40;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label="Payroll outcome chart">
      {total === 0 ? (
        <circle cx="50" cy="50" r={r} fill="none" stroke="#e6e3f2" strokeWidth="18" />
      ) : (
        slices.map((s, i) => {
          const len = (s.value / total) * c;
          const el = (
            <circle
              key={i}
              cx="50"
              cy="50"
              r={r}
              fill="none"
              stroke={s.color}
              strokeWidth="18"
              strokeDasharray={`${len} ${c - len}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 50 50)"
              className="animate-draw"
              style={{ "--len": `${len}`, animationDelay: `${i * 150}ms` } as React.CSSProperties}
            />
          );
          offset += len;
          return el;
        })
      )}
    </svg>
  );
}
