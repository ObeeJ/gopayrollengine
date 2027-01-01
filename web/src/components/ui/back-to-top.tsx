"use client";

import { Check } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { prefersLessMotion } from "./motion";

/** A naira coin that fills up as you scroll, turns into a tick at the end, and flies up when pressed. */
export function BackToTop({ className = "bottom-5" }: { className?: string }) {
  const coin = useRef<HTMLButtonElement>(null);
  const [shown, setShown] = useState(false);
  const [full, setFull] = useState(false);
  const [flying, setFlying] = useState(false);

  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const room = document.documentElement.scrollHeight - window.innerHeight;
      const part = room > 0 ? Math.min(1, window.scrollY / room) : 0;
      coin.current?.style.setProperty("--p", part.toFixed(3));
      setShown(window.scrollY > 500);
      setFull(part > 0.985);
    };
    const onScroll = () => { raf ||= requestAnimationFrame(read); };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <button
      ref={coin}
      type="button"
      aria-label="Back to top"
      inert={!shown}
      data-shown={shown || undefined}
      data-full={full || undefined}
      data-flying={flying || undefined}
      onAnimationEnd={(e) => e.animationName === "coin-fly" && setFlying(false)}
      onClick={() => {
        const calm = prefersLessMotion();
        setFlying(!calm);
        window.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" });
      }}
      className={`coin fixed right-4 z-30 grid h-14 w-14 cursor-pointer place-items-center overflow-hidden rounded-full border-2 border-brand-dark bg-white text-2xl font-extrabold text-dark lg:right-6 ${className}`}
    >
      <span className="coin-fill absolute inset-0 bg-brand-line" aria-hidden="true" />
      <span className="relative" aria-hidden="true">{full ? <Check size={26} strokeWidth={3.2} className="tick text-white" /> : "₦"}</span>
    </button>
  );
}
