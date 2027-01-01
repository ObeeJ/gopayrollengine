import type { Metadata } from "next";
import { PageTop } from "@/components/site/page-top";
import { H2, WRAP } from "@/components/site/type";
import { MainLink } from "@/components/ui/button";
import { Cascade, Reveal, Words } from "@/components/ui/motion";
import { START_LINK } from "@/lib/contact";

export const metadata: Metadata = { title: "Our story | haytcharr", description: "Why we built a payday where nobody has to beg, borrow or wait." };

const BIG = "text-3xl font-semibold leading-[1.15] tracking-tight text-dark lg:text-5xl lg:leading-[1.1]";
const TEXT = "max-w-2xl text-lg leading-relaxed text-body lg:text-xl lg:leading-relaxed";

const PROMISES = [
  ["We will never charge a worker.", "Not a fee, not interest, not a small something. If our costs go up, that is our problem to solve with the business."],
  ["We will show the sum.", "Every fee is on one page. If you cannot work out your bill yourself, we have failed."],
  ["We will tell you when it goes wrong.", "A failed payment gets a name and a reason on your screen. It does not hide inside a total."],
];

// The opening scene is an everyday picture, told as one ("Picture this"), not a claim about a real customer.
export default function AboutPage() {
  return (
    <>
      <PageTop title="Nobody should beg for money they have already earned" lead="That one sentence is why Haytcharr exists." />

      <section className={`${WRAP} space-y-16 pb-20 lg:space-y-28 lg:pb-32`}>
        <Reveal className="grid gap-6 border-t border-dark pt-8 lg:grid-cols-2 lg:gap-16">
          <p className={BIG}>Picture this. It is the 15th, and a child has a fever.</p>
          <div className={`${TEXT} space-y-5`}>
            <p>Her father has worked every day this month. Half of his salary is already earned. But payday is two weeks away, and the pharmacy will not wait two weeks.</p>
            <p>So he does one of two things. He goes to his boss and asks, quietly, hoping nobody else hears. Or he opens a loan app, and pays extra to borrow money when he is already owed some.</p>
          </div>
        </Reveal>

        <Reveal className="grid gap-6 border-t border-dark pt-8 lg:grid-cols-2 lg:gap-16">
          <p className={BIG}>Now picture his boss.</p>
          <div className={`${TEXT} space-y-5`}>
            <p>She is not a wicked person. She has a notebook of who borrowed what, and she is never sure it is right. At month-end she sits with her phone and sends salaries one at a time, checking each account number twice.</p>
            <p>Then the messages start. <em>“Ma, I have not seen alert.”</em> Did it fail? Did she skip him? She scrolls through her bank app to find out. It is almost midnight.</p>
          </div>
        </Reveal>

        <Reveal className="grid gap-6 border-t border-dark pt-8 lg:grid-cols-2 lg:gap-16">
          <p className={BIG}>Two good people, both stuck. And the money was there all along.</p>
          <div className={`${TEXT} space-y-5`}>
            <p>We started Haytcharr because too many people take loans with heavy interest just to reach payday. But we did not want to build a nicer loan. The loan is only the sign. The real problem is how payday works.</p>
            <p>He had earned it. She was going to pay it. The only thing standing between them was a date on the calendar, and a lot of stressful work on that date.</p>
            <p>So we put the two problems together. If one place knows what each person has earned, and also sends the salary, then a worker can collect some of it early and it sorts itself out on payday. No notebook. No awkward talk. No loan.</p>
            <p>And because nobody has to chase anybody, there is no reason to charge the worker. So we don&apos;t.</p>
            <p className="font-semibold text-dark">Early pay is only one part. Salaries, tax, payslips and work hours are in the same place, and we are still building. We want payday to be a good day for everybody in the business.</p>
          </div>
        </Reveal>
      </section>

      <section className="bg-dark py-20 lg:py-32">
        <div className={WRAP}>
          <Words className="max-w-4xl text-4xl font-semibold leading-[1.05] tracking-tight text-white sm:text-5xl lg:text-7xl" text="Three things we will not bend on" />
          <Cascade className="mt-12 grid gap-10 lg:grid-cols-3">
            {PROMISES.map(([title, body]) => (
              <div key={title} className="item border-t border-white/40 pt-5">
                <p className="text-2xl font-semibold tracking-tight text-white">{title}</p>
                <p className="mt-3 text-lg leading-relaxed text-brand-line">{body}</p>
              </div>
            ))}
          </Cascade>
        </div>
      </section>

      <section className={`${WRAP} py-20 lg:py-32`}>
        <div className="grid gap-6 lg:grid-cols-2 lg:gap-16">
          <Words className={H2} text="We are just starting" />
          <Reveal className={`${TEXT} space-y-5`}>
            <p>We are a small team in Nigeria. We do not have a wall of awards to show you. What we have is a clear idea, a product you can try, and an inbox where a real person answers.</p>
            <p>The name is how you say H-R. Big companies have a whole HR department to look after their people. We think the bakery with five workers deserves that too.</p>
            <p className="font-semibold text-dark">If you pay people, even just one, we built this for you.</p>
            <MainLink href={START_LINK} className="w-full sm:w-auto">Set up my business</MainLink>
          </Reveal>
        </div>
      </section>
    </>
  );
}
