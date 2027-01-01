import { SiteHeader } from "@/components/site/header";
import { Faqs } from "@/components/site/faqs";
import { H2, H3, LEAD, WRAP } from "@/components/site/type";
import { FAQS } from "@/lib/faqs";
import { PromiseLine } from "@/components/landing/promise";
import { Dictionary } from "@/components/landing/dictionary";
import { BackToTop } from "@/components/ui/back-to-top";
import { MainLink } from "@/components/ui/button";
import { CostStrip } from "@/components/landing/cost-strip";
import { GrassrootsCalculator } from "@/components/landing/grassroots-calculator";
import { FeeExplorer } from "@/components/landing/fee-explorer";
import { Hero } from "@/components/landing/hero";
import { Footer } from "@/components/landing/footer";
import { Reveal, Words } from "@/components/ui/motion";
import { AddStage, EarlyStage, PayrollStage } from "@/components/landing/stages";
import { Compare, WhyFree, WorksWith } from "@/components/landing/story";
import { Workplaces } from "@/components/landing/workplaces";
import { START_LINK } from "@/lib/contact";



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
      <SiteHeader />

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

        <section id="questions" className={`${WRAP} pb-20 lg:pb-32`}>
          <div className="grid gap-8 border-t border-dark pt-6 lg:grid-cols-2">
            <Words className={H2} text="Fair questions" />
            <Faqs items={FAQS} />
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
