import type { Metadata } from "next";
import Link from "next/link";
import { ContactForm } from "@/components/site/contact-form";
import { PageTop } from "@/components/site/page-top";
import { WRAP } from "@/components/site/type";
import { Cascade, Reveal } from "@/components/ui/motion";

export const metadata: Metadata = { title: "Contact us | haytcharr", description: "Talk to a real person at Haytcharr." };

const HELP = [
  ["You run a business", "Create your account yourself in a minute. If you get stuck, tell us where, and we will help."],
  ["You are a worker", "If your pay looks wrong, ask your employer first. They can see your hours and salary. If the app is the problem, write to us."],
  ["A payment went wrong", "Send the worker's name, the month and the amount. Leave out the full account number."],
];

export default function ContactPage() {
  return (
    <>
      <PageTop title="Talk to a real person" lead="Ask us anything. No question is too small, especially about your money." />
      <section className={`${WRAP} grid gap-14 pb-24 lg:grid-cols-2 lg:gap-20 lg:pb-32`}>
        <Reveal><ContactForm /></Reveal>
        <Cascade>
          {HELP.map(([title, body]) => (
            <div key={title} className="item border-t border-dark py-6">
              <h2 className="text-2xl font-semibold tracking-tight text-dark">{title}</h2>
              <p className="mt-2 max-w-lg text-lg text-body">{body}</p>
            </div>
          ))}
          <p className="item border-t border-dark pt-6 text-lg text-body">Your answer may already be in our <Link href="/#questions" className="font-semibold text-brand-dark underline">questions</Link>.</p>
        </Cascade>
      </section>
    </>
  );
}
