"use client";

import { useEffect, useRef, useState } from "react";

/** Fade-and-rise entrance, staggered by `index` (60ms apart). */
export function Rise({
  index = 0,
  className = "",
  children,
}: {
  index?: number;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`rise ${className}`} style={{ "--d": `${index * 60}ms` } as React.CSSProperties}>
      {children}
    </div>
  );
}

const reduced = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Counts up to `value` once on mount; shows the final number straight away for reduced motion. */
export function CountUp({
  value,
  format = (n: number) => Math.round(n).toLocaleString("en-NG"),
  durationMs = 900,
}: {
  value: number;
  format?: (n: number) => string;
  durationMs?: number;
}) {
  const [shown, setShown] = useState(reduced() ? value : 0);
  const raf = useRef<number | null>(null);
  useEffect(() => {
    if (reduced() || value === 0) {
      raf.current = requestAnimationFrame(() => setShown(value));
      return () => {
        if (raf.current) cancelAnimationFrame(raf.current);
      };
    }
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      setShown(value * (1 - (1 - t) ** 3)); // ease-out cubic
      if (t < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, [value, durationMs]);
  return <span aria-label={format(value)}>{format(shown)}</span>;
}
