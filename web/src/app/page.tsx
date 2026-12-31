import Link from "next/link";
import { CostStrip } from "@/components/landing/cost-strip";
import { GrassrootsCalculator } from "@/components/landing/grassroots-calculator";
import { FeeExplorer } from "@/components/landing/fee-explorer";
import { Hero } from "@/components/landing/hero";
import { Reveal } from "@/components/landing/motion";
import { AddStage, EarlyStage, PayrollStage } from "@/components/landing/stages";
import { Workplaces } from "@/components/landing/workplaces";
import { Logo } from "@/components/ui/logo";

const WRAP = "mx-auto max-w-[1440px] px-4 sm:px-6";
const H2 = "text-4xl font-medium leading-[1.05] tracking-[-0.023em] text-dark sm:text-5xl lg:text-[64px] lg:leading-none";
const H3 = "text-3xl font-medium leading-[1.05] tracking-[-0.021em] text-dark lg:text-4xl";
const LEAD = "text-lg leading-snug tracking-[-0.01em] text-body lg:text-xl";

const FAQS = [
  {
    q: "I am not good with computers. Can I use this?",
    a: "Yes. Every screen uses plain words, and it tells you the next step. Paying everyone at month-end is one button.",
  },
  {
    q: "Is early pay a loan?",
    a: "No. Workers can only collect part of the pay they have already earned, at no cost. It is taken off their next salary.",
  },
  {
    q: "Is my money safe?",
    a: "Your salary money sits in a bank account in your business name. Every payment is recorded, and the app keeps early pay within the legal one-third limit.",
  },
] as const;

function Chapter({ tab, title, body, children }: { tab: string; title: string; body: string; children: React.ReactNode }) {
  return (
    <section className={`${WRAP} pb-20 lg:pb-32`}>
      <Tab>{tab}</Tab>
      <Reveal kind="stagger" className="grid gap-3 py-6 md:grid-cols-2 md:gap-12">
        <h3 className={H3}>{title}</h3>
        <p className={`${LEAD} max-w-xl`}>{body}</p>
      </Reveal>
      <Reveal>{children}</Reveal>
    </section>
  );
}

function Tab({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex border-b border-dark">
      <span className="grid h-7 w-7 place-items-center border border-b-0 border-dark" aria-hidden="true">
        <span className="h-2 w-2 rounded-full bg-dark" />
      </span>
      <p className="flex h-7 items-center border border-b-0 border-l-0 border-dark px-2 text-sm text-dark">{children}</p>
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className="landing min-h-screen bg-white text-ink">
      <div className="read-progress" aria-hidden="true" />
      <header className="sticky top-0 z-40 h-16 bg-white">
        <div className="mx-auto grid h-full max-w-[1440px] grid-cols-[1fr_auto] items-center px-4 sm:px-6 lg:grid-cols-3">
          <Link href="/" className="inline-flex items-center justify-self-start">
            <Logo />
          </Link>
          <nav aria-label="Primary" className="hidden items-center justify-center gap-7 text-sm text-dark lg:flex">
            <a href="#how" className="sweep">How it works</a>
            <a href="#calculator" className="sweep">Check your cost</a>
            <a href="#pricing" className="sweep">Price</a>
          </nav>
          <div className="flex items-center gap-5 justify-self-end text-sm text-dark">
            <Link href="/worker/sign-in" className="hidden sweep sm:inline">
              Worker login
            </Link>
            <Link href="/sign-in" className="inline-flex h-10 items-center whitespace-nowrap rounded-full border border-dark/25 px-4 hover:bg-brand-soft">
              Business login
            </Link>
          </div>
        </div>
      </header>

      <main>
        <Hero />
        <p className={`${WRAP} pt-3 text-sm text-muted`}>Example data. Names and amounts on this page are made up.</p>

        <section className={`${WRAP} py-20 lg:py-32`}>
          <div className="border-t border-dark pt-6">
            <Reveal><h2 className={`${H2} max-w-4xl`}>Payday is about people, not spreadsheets</h2></Reveal>
          </div>
          <Reveal kind="wipe" className="mt-10 lg:mt-16">
            <Workplaces />
          </Reveal>
        </section>

        <div id="how" className="scroll-mt-20">
          <Chapter
            tab="Add"
            title="Bring your staff list as it is"
            body="Type names and bank details one by one, or upload the list you already keep in Excel, saved as CSV."
          >
            <AddStage />
          </Chapter>
          <Chapter
            tab="Collect"
            title="Let staff reach the pay they have earned"
            body="It is not a loan. There is no fee and no interest, and it simply comes off their next salary."
          >
            <EarlyStage />
          </Chapter>
          <Chapter
            tab="Pay"
            title="Send every salary with one click"
            body="Each worker's money goes to their own bank. Early pay is taken off for you, and you can see who has been paid."
          >
            <PayrollStage />
          </Chapter>
        </div>

        <section id="calculator" className={`${WRAP} scroll-mt-20 pb-20 lg:pb-32`}>
          <Reveal>
            <GrassrootsCalculator />
          </Reveal>
        </section>

        <section id="pricing" className={`${WRAP} scroll-mt-20 pb-20 lg:pb-32`}>
          <div className="border-t border-dark pt-6">
            <h2 className={H2}>See exactly what payday costs</h2>
          </div>
          <p className={`${LEAD} mt-5 max-w-xl`}>Drag the slider. The fee is worked out in front of you, and everything you could pay is on this panel.</p>
          <Reveal className="mt-10 lg:mt-14">
            <FeeExplorer />
          </Reveal>
        </section>

        <section className={`${WRAP} pb-20 lg:pb-32`}>
          <div className="grid gap-8 border-t border-dark pt-6 lg:grid-cols-2">
            <h2 className={H2}>Fair questions</h2>
            <Reveal kind="stagger">
              {FAQS.map((item) => (
                <details key={item.q} className="border-b border-dark py-5 first:pt-0 lg:first:pt-3">
                  <summary className="flex cursor-pointer justify-between gap-4 text-lg font-medium text-dark lg:text-xl">{item.q}</summary>
                  <p className="mt-3 max-w-xl text-base leading-relaxed text-body">{item.a}</p>
                </details>
              ))}
            </Reveal>
          </div>
        </section>

        <section className={WRAP}>
          <div className="border-t border-dark py-24 text-center lg:py-40">
            <h2 className={`${H2} mx-auto max-w-3xl text-balance`}>Make this month&apos;s payday the easy one</h2>
            <div className="mt-10 lg:mt-12">
              <CostStrip />
            </div>
          </div>
        </section>
      </main>

      <footer className={WRAP}>
        <div className="grid gap-10 border-t border-dark py-12 text-sm sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_2fr] lg:gap-6">
          <div>
            <Logo />
            <p className="mt-4 max-w-[30ch] text-body">Easy salaries and free early pay for Nigerian businesses.</p>
          </div>
          <nav aria-label="Log in">
            <p className="text-muted">Log in</p>
            <Link href="/sign-in" className="mt-2 block py-2 text-dark hover:underline">Business login</Link>
            <Link href="/worker/sign-in" className="block py-2 text-dark hover:underline">Worker login</Link>
          </nav>
          <nav aria-label="On this page">
            <p className="text-muted">On this page</p>
            <a href="#how" className="mt-2 block py-2 text-dark hover:underline">How it works</a>
            <a href="#calculator" className="block py-2 text-dark hover:underline">Check your cost</a>
            <a href="#pricing" className="block py-2 text-dark hover:underline">Price</a>
          </nav>
          <p className="text-body lg:text-right">Photographs from Nappy. The people shown are not customers.</p>
        </div>
      </footer>
    </div>
  );
}
