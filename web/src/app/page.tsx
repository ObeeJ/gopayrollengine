import { PromiseLine } from "@/components/landing/promise";
import { SayIt } from "@/components/ui/say-it";
import { Dictionary } from "@/components/landing/dictionary";
import { BackToTop } from "@/components/ui/back-to-top";
import { MainLink } from "@/components/ui/button";
import Link from "next/link";
import { CostStrip } from "@/components/landing/cost-strip";
import { GrassrootsCalculator } from "@/components/landing/grassroots-calculator";
import { FeeExplorer } from "@/components/landing/fee-explorer";
import { Hero } from "@/components/landing/hero";
import { Footer } from "@/components/landing/footer";
import { Reveal, Words } from "@/components/ui/motion";
import { AddStage, EarlyStage, PayrollStage } from "@/components/landing/stages";
import { Compare, WhyFree, WorksWith } from "@/components/landing/story";
import { Workplaces } from "@/components/landing/workplaces";
import { HomeLogo } from "@/components/ui/logo";
import { START_LINK } from "@/lib/contact";

const WRAP = "mx-auto max-w-[1440px] px-4 sm:px-6";
const H2 = "text-4xl font-medium leading-[1.05] tracking-[-0.023em] text-dark sm:text-5xl lg:text-[64px] lg:leading-none";
const H3 = "text-3xl font-medium leading-[1.05] tracking-[-0.021em] text-dark lg:text-4xl";
const LEAD = "text-lg leading-snug tracking-[-0.01em] text-body lg:text-xl";

const FAQS = [
  {
    q: "I am not good with computers. Can I use this?",
    a: "Yes. Every screen uses plain words and tells you the next step. If you can send a bank transfer, you can use Haytcharr.",
  },
  {
    q: "Is early pay a loan?",
    a: "No. Workers can only collect part of the pay they have already earned, at no cost. It is taken off their next salary.",
  },
  {
    q: "Is my money safe?",
    a: "Your salary money sits in a bank account in your business name. Every payment is recorded, and the app keeps early pay within the legal one-third limit.",
  },
  {
    q: "What if a payment fails?",
    a: "You will see exactly whose payment failed, and you can send it again. We only charge our fee on money that reached your workers.",
  },
  {
    q: "Do I pay anything in a month with no salaries?",
    a: "No. There is no monthly subscription. If you pay nobody, you pay us nothing.",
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
          <div className="flex items-center gap-1">
            <HomeLogo />
            <SayIt compact />
          </div>
          <nav aria-label="Primary" className="hidden items-center justify-center gap-7 text-sm text-dark lg:flex">
            <a href="#how" className="sweep">How it works</a>
            <a href="#calculator" className="sweep">What it costs</a>
            <a href="#why" className="sweep">Free early pay</a>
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
        <section className={WRAP}>
          <PromiseLine />
          <Dictionary />
          <WorksWith />
        </section>

        <section className={`${WRAP} pb-20 pt-20 lg:pb-32 lg:pt-28`}>
          <Words className={`${H2} max-w-4xl`} text="Month-end stress, solved" />
          <p className={`${LEAD} mt-5 max-w-2xl`}>The same problems, before and after Haytcharr.</p>
          <div className="mt-10 lg:mt-14">
            <Compare />
          </div>
        </section>

        <section className={`${WRAP} pb-20 lg:pb-32`}>
          <div className="border-t border-dark pt-6">
            <Words className={`${H2} max-w-4xl`} text="Whatever work you do, your people get paid" />
          </div>
          <Reveal kind="wipe" className="mt-10 lg:mt-16">
            <Workplaces />
          </Reveal>
        </section>

        <div id="how" className="scroll-mt-20">
          <div className={`${WRAP} pb-12 lg:pb-16`}>
            <Words className={H2} text="Three steps, and payday is done" />
            <p className={`${LEAD} mt-5 max-w-2xl`}>Press the buttons and try it. Nothing real is sent.</p>
          </div>
          <Chapter
            tab="Step 1: add your staff"
            title="Bring your staff list as it is"
            body="Type the names, or upload your Excel list saved as CSV."
          >
            <AddStage />
          </Chapter>
          <Chapter
            tab="Step 2: let them collect early"
            title="If someone needs money, they help themselves"
            body="They collect pay they have already earned, free. It comes off their next salary."
          >
            <EarlyStage />
          </Chapter>
          <Chapter
            tab="Step 3: pay everybody"
            title="Send every salary with one click"
            body="Money goes to each worker's own bank, and you see who has been paid."
          >
            <PayrollStage />
          </Chapter>
        </div>

        <section id="calculator" className={`${WRAP} scroll-mt-20 pb-20 lg:pb-32`}>
          <Words className={H2} text="Every naira, explained" />
          <p className={`${LEAD} mb-10 mt-5 max-w-2xl lg:mb-14`}>Put in your own numbers and see exactly how they add up.</p>
          <Reveal>
            <GrassrootsCalculator />
          </Reveal>
        </section>

        <section id="pricing" className={`${WRAP} scroll-mt-20 pb-20 lg:pb-32`}>
          <div className="border-t border-dark pt-6">
            <Words className={H2} text="The more you pay out, the lower our rate" />
          </div>
          <p className={`${LEAD} mt-5 max-w-xl`}>Drag the slider. Every charge we have is on this panel.</p>
          <Reveal className="mt-10 lg:mt-14">
            <FeeExplorer />
          </Reveal>
        </section>

        <section id="why" className={`${WRAP} scroll-mt-20 pb-20 lg:pb-32`}>
          <Words className={`${H2} max-w-4xl`} text="Built to end mid-month borrowing" />
          <p className={`${LEAD} mb-12 mt-5 max-w-2xl lg:mb-16`}>Your worker gets their own money early. Your business covers a 1% fee, so they never pay.</p>
          <WhyFree />
        </section>

        <section className={`${WRAP} pb-20 lg:pb-32`}>
          <div className="grid gap-8 border-t border-dark pt-6 lg:grid-cols-2">
            <Words className={H2} text="Fair questions" />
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
            <Words className={`${H2} mx-auto max-w-3xl text-balance`} text="Make this month's payday the easy one" />
            <p className={`${LEAD} mx-auto mt-5 max-w-xl`}>Tell us your business name. We will help you set up.</p>
            <MainLink href={START_LINK} className="mt-8 w-full sm:w-auto">Set up my business</MainLink>
            <p className="mb-4 mt-12 text-base text-body">Or check your cost first</p>
            <CostStrip />
          </div>
        </section>
      </main>

      <Footer />
      <BackToTop />
    </div>
  );
}
