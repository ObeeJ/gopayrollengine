"use client";

import { useEffect, useRef, useState } from "react";

export const prefersLessMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Turns true once, the first time the element scrolls into view. */
export function useSeen<T extends HTMLElement>(amount = 0.2) {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setSeen(true);
        io.disconnect();
      },
      { threshold: amount },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [amount]);
  return [ref, seen] as const;
}

/** Entrance on scroll. The hidden start state lives in globals.css and only applies when scripts can run. */
export function Reveal({
  kind = "up",
  delay = 0,
  className = "",
  children,
}: {
  kind?: "up" | "wipe" | "stagger";
  delay?: number;
  className?: string;
  children: React.ReactNode;
}) {
  const [ref, seen] = useSeen<HTMLDivElement>(0.12);
  return (
    <div
      ref={ref}
      data-reveal={kind}
      data-seen={seen || undefined}
      className={className}
      style={{ "--d": `${delay}ms` } as React.CSSProperties}
    >
      {children}
    </div>
  );
}

/** Glides from the number on screen to the new one. Screen readers get only the final value. */
export function Tween({ value, format, ms = 450 }: { value: number; format: (n: number) => string; ms?: number }) {
  const [shown, setShown] = useState(value);
  const current = useRef(value);
  useEffect(() => {
    const from = current.current;
    if (from === value) return;
    const start = performance.now();
    const length = prefersLessMotion() ? 1 : ms;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / length));
      current.current = p === 1 ? value : Math.round(from + (value - from) * (1 - (1 - p) ** 3));
      setShown(current.current);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return (
    <>
      <span aria-hidden="true">{format(shown)}</span>
      <span className="sr-only">{format(value)}</span>
    </>
  );
}

/** A soft light that follows the mouse across a coloured stage. */
export function Glow({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return (
    <div
      className={`glow ${className}`}
      onPointerMove={(e) => {
        const box = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--x", `${e.clientX - box.left}px`);
        e.currentTarget.style.setProperty("--y", `${e.clientY - box.top}px`);
      }}
    >
      {children}
    </div>
  );
}

/** Counts 0 → steps while `running`, one step every `ms`. Goes straight to the end for people who prefer less motion. */
export function useSteps(running: boolean, steps: number, ms: number) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!running || n >= steps) return;
    const less = prefersLessMotion();
    const id = window.setTimeout(() => setN(less ? steps : n + 1), less ? 0 : ms);
    return () => window.clearTimeout(id);
  }, [running, n, steps, ms]);
  return [n, setN] as const;
}
