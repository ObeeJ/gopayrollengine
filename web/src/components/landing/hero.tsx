"use client";

import { ArrowDown, Check } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";
import { LogoMark } from "@/components/ui/logo";
import { CostStrip } from "./cost-strip";
import { prefersLessMotion, useSteps } from "./motion";

// Example amounts: one alert lands for every five workers paid.
const ALERTS = ["₦70,000", "₦60,000", "₦85,000", "₦55,000", "₦120,000"];

/** Credit alerts land once by themselves; after that the visitor can press the button and send them again. */
export function Hero() {
  const [sending, setSending] = useState(false);
  const [paid, setPaid] = useSteps(sending, 25, 170);
  const done = paid === 25;
  const landed = ALERTS.slice(0, Math.floor(paid / 5)).map((amount, i) => ({ amount, i })).reverse().slice(0, 3);

  useEffect(() => {
    const id = window.setTimeout(() => setSending(true), prefersLessMotion() ? 0 : 1300);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <section>
      <div className="relative overflow-hidden bg-dark lg:h-[min(calc(100svh-168px),860px)] lg:min-h-[600px]">
        <div className="relative h-[400px] sm:h-[520px] lg:absolute lg:inset-0 lg:h-auto">
          {/* Stock photograph (Nappy, CC0). He is not a customer, so nothing here names or quotes him. */}
          <Image
            src="/landing/shop.webp"
            alt="A shop owner looking down at his phone, with beads and woven cloth hanging behind him"
            fill
            preload
            sizes="100vw"
            className="settle object-cover object-[72%_30%] lg:object-[50%_72%]"
          />
          <div className="absolute inset-0 bg-linear-to-t from-dark via-dark/10 to-transparent lg:bg-linear-to-r lg:from-dark lg:via-dark/75 lg:via-40% lg:to-transparent lg:to-70%" aria-hidden="true" />

          <ul className="absolute right-4 top-4 w-[250px] sm:right-6 sm:w-[320px] lg:bottom-10 lg:right-10 lg:top-auto xl:right-16" aria-hidden="true">
            {landed.map(({ amount, i }, place) => (
              <li key={i} className={`drop grid transition-opacity duration-500 ${["opacity-100", "opacity-90 max-lg:hidden", "opacity-70 max-lg:hidden"][place]}`}>
                <div className="min-h-0 overflow-hidden">
                  <div className="mb-2.5 flex items-center gap-3 rounded-2xl bg-white/95 p-3 text-dark sm:p-4">
                    <LogoMark />
                    <div className="min-w-0 flex-1">
                      <p className="flex justify-between text-sm text-body">
                        Credit alert <span>now</span>
                      </p>
                      <p className="text-lg font-semibold tabular-nums tracking-tight sm:text-xl">{amount}</p>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative mx-auto flex h-full max-w-[1440px] flex-col justify-center px-4 pb-10 sm:px-6 lg:pb-0">
          <h1 className="-mt-10 text-[54px] font-bold leading-[0.95] tracking-[-0.045em] text-white sm:text-[88px] lg:mt-0 xl:text-[116px]">
            {["One", "click."].map((w, i) => (
              <span key={w}>
                <span className="word" style={{ "--d": `${i * 110}ms` } as React.CSSProperties}>{w}</span>{" "}
              </span>
            ))}
            <br />
            {["Everybody", "gets", "alert."].map((w, i) => (
              <span key={w}>
                <span className="word" style={{ "--d": `${320 + i * 110}ms` } as React.CSSProperties}>{w}</span>
                {w === "Everybody" ? <br /> : " "}
              </span>
            ))}
          </h1>
          <p className="enter mt-6 max-w-[500px] text-lg leading-snug text-white lg:text-xl" style={{ "--d": "700ms" } as React.CSSProperties}>
            Run payday in minutes, straight to every worker&apos;s bank. Staff can collect pay they have already earned before month-end, free.
          </p>
          <div className="enter mt-8 flex flex-wrap items-center gap-x-6 gap-y-4" style={{ "--d": "850ms" } as React.CSSProperties}>
            <button
              type="button"
              disabled={sending && !done}
              onClick={() => {
                setPaid(0);
                setSending(true);
              }}
              className={`relative h-16 w-full cursor-pointer overflow-hidden bg-white px-8 text-lg font-semibold text-dark hover:bg-brand-soft disabled:cursor-default sm:w-[290px] ${sending && !done ? "" : "nudge"}`}
            >
              <span
                className={`absolute inset-0 origin-left bg-brand-line transition-transform duration-200 ${sending && !done ? "" : "opacity-0"}`}
                style={{ transform: `scaleX(${paid / 25})` }}
                aria-hidden="true"
              />
              <span className="relative inline-flex items-center gap-2 tabular-nums">
                {done && <Check size={20} className="pop" aria-hidden="true" />}
                {done ? "All paid. Do it again" : sending ? `Paying ${paid} of 25` : "Pay everybody"}
              </span>
            </button>
            <a href="#how" className="group inline-flex h-12 items-center gap-2 text-lg font-medium text-white">
              See how it works
              <ArrowDown size={18} className="transition-transform group-hover:translate-y-1" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>

      <div className="mx-auto grid max-w-[1440px] items-center gap-4 px-4 py-6 sm:px-6 lg:h-[104px] lg:grid-cols-[1fr_auto] lg:py-0">
        <p className="text-xl font-medium tracking-tight text-dark lg:text-2xl">What would it cost your business?</p>
        <div className="w-full lg:w-[540px]">
          <CostStrip />
        </div>
      </div>
    </section>
  );
}
