"use client";

import { MainLink } from "@/components/ui/button";
import { ArrowDown, Check, Pause, Play } from "lucide-react";
import { useEffect, useState } from "react";
import { LogoMark } from "@/components/ui/logo";
import { START_LINK } from "@/lib/contact";
import { prefersLessMotion, useSteps } from "@/components/ui/motion";

// A made-up example. Three workers show in the list; all four get an alert.
const STAFF = 25;
const TOTAL = 1_750_000;
const PEOPLE = [["Halima", "Nurse", 85_000], ["Tunde", "Driver", 70_000], ["Ifeoma", "Front desk", 60_000], ["Sani", "Security", 55_000]] as const;

const HEADLINE = ["One click.", "Everybody", "gets alert"];
// How many letters come before each line, so the letters land in reading order.
const LINE_START = [0, 9, 18];
const CAPTION =
  "Pay all your staff at once. Anyone short of cash can collect pay they have already earned, free.".split(" ");

// Where each worker's phone lands around the pay list on a wide screen, and how far it flies to get there.
const PHONES = [
  { place: "left-0 top-2", fly: "300px, 90px", tilt: "-5deg" },
  { place: "right-0 top-16", fly: "-300px, 60px", tilt: "4deg" },
  { place: "left-8 top-[190px]", fly: "260px, 0px", tilt: "3deg" },
  { place: "right-6 top-[236px]", fly: "-260px, -20px", tilt: "-4deg" },
] as const;

// A burst of naira and dots when the last worker is paid. Fixed positions, so server and browser agree.
const BURST = Array.from({ length: 16 }, (_, i) => {
  const angle = (i / 16) * Math.PI * 2;
  const reach = 240 + ((i * 67) % 190);
  return { x: Math.round(Math.cos(angle) * reach * 1.5), y: Math.round(Math.sin(angle) * reach * 0.8), spin: (i * 83) % 360, colour: ["text-accent", "text-brand", "text-accent", "text-brand-line"][i % 4] };
});

const naira = (n: number) => `₦${n.toLocaleString("en-NG")}`;
const delay = (ms: number) => ({ "--d": `${ms}ms` }) as React.CSSProperties;

/** Payday runs once by itself; after that the visitor can run it again. */
export function Hero() {
  const [sending, setSending] = useState(false);
  const [step, setStep] = useSteps(sending, 25, 170);
  const [still, setStill] = useState(false);
  const [run, setRun] = useState(0);
  const [turn, setTurn] = useState(0);
  const done = step === 25;
  const landed = Math.floor(step / 6);
  const paid = Math.round((STAFF * step) / 25);
  // While paying, show the newest alert. Afterwards, take turns through the team.
  const alert = landed === 0 ? null : PEOPLE[done ? (3 + turn) % 4 : landed - 1];

  useEffect(() => {
    const id = window.setTimeout(() => setSending(true), prefersLessMotion() ? 0 : 1900);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!done || still || prefersLessMotion()) return;
    const id = window.setInterval(() => setTurn((n) => n + 1), 2800);
    return () => window.clearInterval(id);
  }, [done, still]);

  const payAgain = () => {
    setRun((n) => n + 1);
    setTurn(0);
    setStep(0);
    setSending(true);
  };

  return (
    <section>
      <div className={`relative overflow-hidden bg-white ${still ? "still" : ""}`}>
        <div className="relative mx-auto flex max-w-[1440px] flex-col items-center px-4 pb-12 pt-10 text-center sm:px-6 lg:pt-12">
          {/* A new key plays the words again on every run. */}
          <div key={run}>
            <p className="enter text-sm font-semibold text-brand-dark lg:text-lg" style={delay(0)}>
              For any business, 1 worker or 1,000
            </p>
            <h1
              aria-label="One click. Everybody gets alert."
              className="mt-4 text-[54px] font-bold leading-[1.02] tracking-[-0.045em] text-dark sm:text-[76px] xl:text-[92px]"
            >
              <span aria-hidden="true">
                {HEADLINE.map((line, i) => (
                  <span key={line} className={i === 0 ? "block" : ""}>
                    <span className="call" style={delay(150 + i * 190)}>
                      {line.split(" ").map((word, w, words) => (
                        <span key={word}>
                          {w > 0 && " "}
                          <span className="inline-block whitespace-nowrap">
                            {[...word].map((ch, c) => {
                              const n = LINE_START[i] + words.slice(0, w).join("").length + c;
                              return (
                                <span key={c} className={`letter ${done ? "letter-wave" : ""}`} style={{ ...delay(480 + n * 34), "--w": `${n * 28}ms` } as React.CSSProperties}>
                                  {ch}
                                </span>
                              );
                            })}
                          </span>
                        </span>
                      ))}
                      {/* The full stop is a notification dot: it pings each time somebody is paid. */}
                      {i === 2 && <span key={landed} className={`alert-dot ${landed > 0 ? "alert-dot-ping" : ""}`} />}
                    </span>{" "}
                  </span>
                ))}
              </span>
            </h1>
            <p className="mx-auto mt-5 max-w-[600px] text-balance text-lg leading-snug text-body lg:text-xl">
              {CAPTION.map((word, i) => (
                <span key={i}>
                  <span className="enter inline-block" style={delay(1000 + i * 36)}>{word}</span>{" "}
                </span>
              ))}
            </p>
          </div>

          <div className="enter mt-7 flex w-full flex-wrap items-center justify-center gap-x-6 gap-y-3" style={delay(1250)}>
            <MainLink href={START_LINK} className="w-full sm:w-auto">Set up my business</MainLink>
            <a href="#calculator" className="group inline-flex h-12 items-center gap-2 text-lg font-medium text-dark max-sm:hidden">
              See what I would pay
              <ArrowDown size={18} className="transition-transform group-hover:translate-y-1" aria-hidden="true" />
            </a>
          </div>

          <div
            className="parallax relative mt-10 w-full max-w-[1180px] text-left"
            onPointerMove={(e) => {
              if (e.pointerType !== "mouse" || still || prefersLessMotion()) return;
              const box = e.currentTarget.getBoundingClientRect();
              e.currentTarget.style.setProperty("--mx", String(((e.clientX - box.left) / box.width - 0.5) * 2));
              e.currentTarget.style.setProperty("--my", String(((e.clientY - box.top) / box.height - 0.5) * 2));
            }}
            onPointerLeave={(e) => {
              e.currentTarget.style.setProperty("--mx", "0");
              e.currentTarget.style.setProperty("--my", "0");
            }}
          >
            {done && (
              <div key={run} className="absolute left-1/2 top-1/3" aria-hidden="true">
                {BURST.map((bit, i) => (
                  <span key={i} className={`burst ${bit.colour}`} style={{ "--to": `${bit.x}px, ${bit.y}px`, "--spin": `${bit.spin}deg`, ...delay((i % 5) * 40) } as React.CSSProperties}>
                    {i % 3 === 0 ? <i className="block h-3 w-3 rounded-full bg-current" /> : "₦"}
                  </span>
                ))}
              </div>
            )}

            {/* Each worker's phone flies out of the list as they are paid. */}
            <div className="max-lg:hidden" aria-hidden="true">
              {PEOPLE.map(([name, , pay], i) => (
                landed > i && (
                  <div key={`${run}-${name}`} className={`drift absolute z-10 w-[215px] xl:w-[250px] ${PHONES[i].place}`}>
                    <div className="phone-in" style={{ "--fly": PHONES[i].fly, "--tilt": PHONES[i].tilt } as React.CSSProperties}>
                      <div className="bob" style={delay(i * -900)}>
                        <AlertCard name={name} pay={pay} ping={done && turn % 4 === i} />
                      </div>
                    </div>
                  </div>
                )
              ))}
            </div>

            <div className="sheet-in relative mx-auto w-full max-w-[560px] pb-10 lg:max-w-[440px] lg:pb-0 xl:max-w-[520px]">
              <div className="tilt rounded-2xl border border-brand-line bg-white p-4 text-dark shadow-[0_24px_60px_-28px_rgb(8_47_73/0.35)] max-lg:pb-9 sm:p-5">
                <button
                  type="button"
                  disabled={sending && !done}
                  onClick={payAgain}
                  className={`springy relative h-14 w-full cursor-pointer overflow-hidden rounded-lg bg-dark text-lg font-semibold text-white hover:bg-brand-dark disabled:cursor-default ${sending && !done ? "" : "nudge"}`}
                >
                  <span
                    className={`absolute inset-0 origin-left bg-brand transition-transform duration-200 ${sending && !done ? "" : "opacity-0"}`}
                    style={{ transform: `scaleX(${step / 25})` }}
                    aria-hidden="true"
                  />
                  <span className="relative inline-flex items-center gap-2 tabular-nums">
                    {done && <Check size={20} className="pop" aria-hidden="true" />}
                    {done ? "All paid. Do it again" : sending ? `Paying ${paid} of ${STAFF}` : `Pay all ${STAFF} workers`}
                  </span>
                </button>

                <div aria-hidden="true">
                  <ul className="mt-2">
                    {PEOPLE.slice(0, 3).map(([name, job, pay], i) => (
                      <li key={name} className={`relative flex h-[50px] items-center gap-3 border-b border-line px-2 ${landed > i ? "row-paid" : ""}`}>
                        <span className={`relative grid h-6 w-6 shrink-0 place-items-center rounded-full border ${landed > i ? "border-brand bg-brand text-white" : "border-line"}`}>
                          {landed > i && <Check size={14} strokeWidth={3} className="tick" />}
                        </span>
                        <span className="relative flex-1 truncate">
                          <span className="font-semibold">{name}</span> <span className="text-sm text-body">{job}</span>
                        </span>
                        <span className="relative font-semibold tabular-nums">{naira(pay)}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="flex items-end justify-between px-2 pt-3">
                    <p className="text-sm text-body">
                      Workers paid
                      <span className="block text-xl font-bold tabular-nums tracking-tight text-dark">{paid} of {STAFF}</span>
                    </p>
                    <p className="text-right text-sm text-body">
                      Total sent
                      <span className="block text-xl font-bold tabular-nums tracking-tight text-dark">{naira(Math.round((TOTAL * paid) / STAFF))}</span>
                    </p>
                  </div>
                </div>
              </div>

              {/* Small screens have no room around the list, so the alerts take turns here. */}
              <div className="absolute -bottom-2 left-4 h-[68px] w-[270px] lg:hidden" aria-hidden="true">
                {alert && (
                  <div key={alert[0]} className="alert-in">
                    <AlertCard name={alert[0]} pay={alert[2]} />
                  </div>
                )}
              </div>
            </div>
          </div>
          <p className="mt-6 text-sm text-body">A demo. No real money moves.</p>
        </div>

        <button
          type="button"
          onClick={() => setStill(!still)}
          aria-label={still ? "Play background movement" : "Pause background movement"}
          className="absolute bottom-3 right-3 grid h-11 w-11 cursor-pointer place-items-center text-dark motion-reduce:hidden"
        >
          {still ? <Play size={18} aria-hidden="true" /> : <Pause size={18} aria-hidden="true" />}
        </button>
      </div>
    </section>
  );
}

/** What the worker sees: a bank credit alert on their phone. */
function AlertCard({ name, pay, ping = false }: { name: string; pay: number; ping?: boolean }) {
  return (
    <div className={`flex items-center gap-3 rounded-2xl bg-brand-soft px-4 py-2.5 text-dark shadow-[0_12px_28px_-10px_rgb(8_47_73/0.4)] ${ping ? "card-ping" : ""}`}>
      <LogoMark className="h-5 w-5 shrink-0" />
      <p className="min-w-0 flex-1 text-sm text-body">
        {name}&apos;s credit alert
        <span className="flex items-center gap-2 text-lg font-bold leading-tight tabular-nums text-dark">
          <span className="h-2 w-2 rounded-full bg-accent" />+{naira(pay)}
        </span>
      </p>
    </div>
  );
}
