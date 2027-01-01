import { Check } from "lucide-react";
import type { Metadata } from "next";
import { FeeExplorer } from "@/components/landing/fee-explorer";
import { GrassrootsCalculator } from "@/components/landing/grassroots-calculator";
import { Faqs } from "@/components/site/faqs";
import { PageTop } from "@/components/site/page-top";
import { H2, LEAD, WRAP } from "@/components/site/type";
import { MainLink } from "@/components/ui/button";
import { Cascade, Reveal, Words } from "@/components/ui/motion";
import { START_LINK } from "@/lib/contact";
import { FAQS } from "@/lib/faqs";

export const metadata: Metadata = { title: "Pricing | haytcharr", description: "One plan. No subscription. You pay a small fee only when salaries go out." };

const INCLUDED = [
  "Pay everybody with one click",
  "Free early pay for workers",
  "Tax and pension worked out",
  "We cover bank transfer charges",
  "Payslips workers can see on their phone",
  "Hourly workers and timesheets",
  "Upload your staff list from Excel (CSV)",
  "See who was paid, and why any payment failed",
];
const ASK = ["Who pays for early pay?", "Do I pay anything in a month with no salaries?", "What if a payment fails?", "Can I stop using Haytcharr any time?"];

export default function PricingPage() {
  return (
    <>
      <PageTop title="One plan. Everything is in it." lead="No subscription, no charge per worker. You pay a small fee only when salaries go out." />
      <section className={`${WRAP} pb-20 lg:pb-28`}><Reveal><FeeExplorer /></Reveal></section>
      <section className={`${WRAP} pb-20 lg:pb-28`}>
        <div className="grid gap-8 border-t border-dark pt-6 lg:grid-cols-2">
          <Words className={H2} text="What you get" />
          <Cascade className="grid content-start gap-x-8 sm:grid-cols-2">
            {INCLUDED.map((line) => (
              <p key={line} className="item flex items-start gap-3 border-b border-line py-4 text-lg text-dark">
                <Check size={20} strokeWidth={3} className="tick-in mt-1 shrink-0 text-brand-dark" aria-hidden="true" />
                {line}
              </p>
            ))}
          </Cascade>
        </div>
      </section>
      <section id="calculator" className={`${WRAP} pb-20 lg:pb-28`}>
        <Words className={H2} text="Work out your own bill" />
        <p className={`${LEAD} mb-10 mt-4 max-w-xl`}>Put in your numbers and see how they add up.</p>
        <Reveal><GrassrootsCalculator /></Reveal>
      </section>
      <section className={`${WRAP} pb-20 lg:pb-28`}>
        <div className="grid gap-8 border-t border-dark pt-6 lg:grid-cols-2">
          <Words className={H2} text="Money questions" />
          <Faqs items={FAQS.filter((f) => ASK.includes(f.q))} />
        </div>
      </section>
      <div className={`${WRAP} pb-24 text-center lg:pb-32`}><MainLink href={START_LINK} className="w-full sm:w-auto">Set up my business</MainLink></div>
    </>
  );
}
