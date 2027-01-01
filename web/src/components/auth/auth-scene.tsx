"use client";

import { Check, Pause, Play } from "lucide-react";
import { useEffect, useState } from "react";
import { AlertCard } from "@/components/ui/alert-card";
import { prefersLessMotion, Tween, useSteps, Words } from "@/components/ui/motion";

export type Scene = "business" | "worker" | "password";

// Made-up examples, the same people and pay as the home page.
const TEAM = [["Halima", 85_000], ["Tunde", 70_000], ["Ifeoma", 60_000], ["Sani", 55_000]] as const;
const DAYS = 15;
const A_DAY = 70_000 / 30;
const COLLECTED = 10_000;

const SCENES = {
  business: { title: "Everybody gets alert.", steps: TEAM.length, ms: 850 },
  worker: { title: "Your pay grows every day.", steps: DAYS + 1, ms: 230 },
  password: { title: "Only you hold the key.", steps: 12, ms: 190 },
} as const;

const naira = (n: number) => `₦${Math.round(n).toLocaleString("en-NG")}`;

/** Plays what is waiting behind the login, rests, then plays again. Decoration only, so screen readers skip it. */
export function AuthScene({ scene }: { scene: Scene }) {
  const { title, steps, ms } = SCENES[scene];
  const [still, setStill] = useState(false);
  const [step, setStep] = useSteps(!still, steps, ms);
  const [run, setRun] = useState(0);
  const done = step >= steps;

  useEffect(() => {
    if (!done || still || prefersLessMotion()) return;
    const id = window.setTimeout(() => {
      setStep(0);
      setRun((n) => n + 1);
    }, 5000);
    return () => window.clearTimeout(id);
  }, [done, still, setStep]);

  return (
    <aside className={`sticky top-0 h-screen overflow-hidden bg-brand-soft max-lg:hidden ${still ? "still" : ""}`}>
      <div aria-hidden="true" className="flex h-full flex-col justify-center gap-10 px-12 xl:px-20">
        <Words key={run} className="max-w-xl text-balance text-6xl font-bold leading-none tracking-[-0.045em] text-dark xl:text-[80px]" text={title} />
        <div key={`play-${run}`} className="h-[350px] max-w-[440px]">
          {scene === "business" && <TeamPaid step={step} />}
          {scene === "worker" && <PayGrows step={step} />}
          {scene === "password" && <PasswordFills step={step} done={done} />}
        </div>
      </div>
      <button
        type="button"
        onClick={() => setStill(!still)}
        aria-label={still ? "Play the animation" : "Pause the animation"}
        className="absolute bottom-3 right-3 grid h-11 w-11 cursor-pointer place-items-center text-dark motion-reduce:hidden"
      >
        {still ? <Play size={18} aria-hidden="true" /> : <Pause size={18} aria-hidden="true" />}
      </button>
    </aside>
  );
}

function TeamPaid({ step }: { step: number }) {
  return (
    <div className="space-y-3">
      {TEAM.slice(0, step).map(([name, pay], i) => (
        <div key={name} className="alert-in" style={{ marginLeft: i * 20 }}>
          <AlertCard name={name} pay={pay} white />
        </div>
      ))}
    </div>
  );
}

function PayGrows({ step }: { step: number }) {
  const day = Math.min(step, DAYS);
  const collected = step > DAYS;
  return (
    <div>
      <p className="text-lg text-body">Earned by day {day}</p>
      <p className="text-6xl font-bold tabular-nums tracking-[-0.04em] text-brand-dark"><Tween value={Math.round(day * A_DAY)} format={naira} ms={220} /></p>
      <div className="mt-6 grid grid-cols-10 gap-1.5">
        {Array.from({ length: 30 }, (_, i) => (
          <span key={i} className={`h-8 ${i < day ? "pop bg-brand" : "border border-brand-line bg-white"}`} />
        ))}
      </div>
      {collected && (
        <div className="alert-in mt-6 flex items-center justify-between bg-white px-5 py-4 text-dark shadow-[0_12px_28px_-10px_rgb(8_47_73/0.4)]">
          <p className="text-body">Collected early <span className="block text-2xl font-bold text-dark">{naira(COLLECTED)}</span></p>
          <p className="text-right text-body">Fee <span className="pop block text-4xl font-bold text-accent">₦0</span></p>
        </div>
      )}
    </div>
  );
}

function PasswordFills({ step, done }: { step: number; done: boolean }) {
  return (
    <div>
      <div className="grid grid-cols-6 gap-2">
        {Array.from({ length: 12 }, (_, i) => (
          <span key={i} className="grid aspect-square place-items-center border border-brand-line bg-white">
            {i < step && <span className="pop h-4 w-4 rounded-full bg-dark" />}
          </span>
        ))}
      </div>
      {done && (
        <p className="alert-in mt-6 flex items-center gap-3 text-2xl font-bold text-dark">
          <span className="grid h-10 w-10 place-items-center bg-accent text-white"><Check size={24} strokeWidth={3} className="tick" /></span>
          12 or more is strong
        </p>
      )}
    </div>
  );
}
