"use client";

import { useEffect, useRef, useState } from "react";

const LINES = ["Paid before payday,", "for ₦0."];

// Coins thrown out when the last word lands. Fixed positions, so server and browser agree.
const COINS = Array.from({ length: 22 }, (_, i) => {
  const angle = (i / 22) * Math.PI * 2;
  const reach = 170 + ((i * 71) % 230);
  return { to: `${Math.round(Math.cos(angle) * reach * 1.6)}px, ${Math.round(Math.sin(angle) * reach * 0.75)}px`, spin: `${(i * 97) % 540}deg`, colour: ["text-accent", "text-brand", "text-brand-line"][i % 3], delay: 1150 + (i % 6) * 45 };
});

/**
 * Our one promise, said loudly. True in code: the worker fee is always ₦0.
 * Letters slam down one by one, the last word lands with coins and a ring, then a wave keeps
 * running through the line. It plays again every time it comes back on screen.
 */
export function PromiseLine() {
  const box = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    // Starts when a third is showing; resets only once it has fully left, so it never blinks mid-read.
    const io = new IntersectionObserver(([e]) => setOn((was) => (e.intersectionRatio >= 0.33 ? true : e.isIntersecting ? was : false)), { threshold: [0, 0.33] });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={box} data-on={on || undefined} className="promise relative py-20 text-center lg:py-32">
      <h3 className="text-[52px] font-extrabold leading-[0.98] tracking-[-0.05em] text-dark min-[400px]:text-[58px] sm:text-[92px] lg:text-[clamp(88px,8.8vw,132px)]">
        <span className="sr-only">{LINES.join(" ")}</span>
        <span aria-hidden="true">
          {LINES.map((line, l) => (
            <span key={line} className={`block ${l === 1 ? "promise-paid text-accent" : ""}`}>
              {line.split(" ").map((word, w, words) => (
                <span key={word}>
                  <span className="inline-block whitespace-nowrap">
                    {[...word].map((ch, c) => {
                      const n = l * 17 + words.slice(0, w).join("").length + c;
                      return (
                        <span key={c} className="promise-drop inline-block" style={{ "--d": `${n * 48}ms`, "--r": `${((n * 47) % 60) - 30}deg`, "--w": `${2400 + n * 55}ms` } as React.CSSProperties}>
                          <span className="promise-wave inline-block"><span className="hop">{ch}</span></span>
                        </span>
                      );
                    })}
                  </span>{" "}
                </span>
              ))}
            </span>
          ))}
        </span>
      </h3>
      <p className="promise-note mx-auto mt-6 max-w-[34ch] text-balance text-lg text-body lg:mt-8 lg:text-2xl">
        Your workers collect part of what they have already earned. No fee, no interest, no loan.
      </p>
      <div className="pointer-events-none absolute left-1/2 top-[62%]" aria-hidden="true">
        <span className="promise-ring" />
        <span className="promise-ring" style={{ "--d": "1300ms" } as React.CSSProperties} />
        {COINS.map((c, i) => (
          <span key={i} className={`promise-coin ${c.colour}`} style={{ "--to": c.to, "--spin": c.spin, "--d": `${c.delay}ms` } as React.CSSProperties}>₦</span>
        ))}
      </div>
    </div>
  );
}
