"use client";

import { Check, X } from "lucide-react";
import Image from "next/image";
import { payrollFee } from "@/lib/fee";
import { formatNaira } from "@/lib/money";
import { Cascade, Reveal, Tween, useSeen } from "@/components/ui/motion";

/* ---- Services the product connects to (see internal/integrations). They are suppliers, not sponsors. ---- */
const SERVICES = [
  { name: "Monnify", job: "Moves the salary money", src: "/works-with/monnify.png", icon: true },
  { name: "Paystack", job: "Second route for payments", src: "/works-with/paystack.png", icon: true },
  { name: "Dojah", job: "Checks each worker's BVN", src: "/works-with/dojah.svg", icon: false },
  { name: "Termii", job: "Texts workers their login code", src: "/works-with/termii.svg", icon: false },
] as const;

export function WorksWith() {
  return (
    <div className="border-y border-line py-8">
      <p className="text-base text-body">Haytcharr works with services Nigerian businesses already use</p>
      <Reveal kind="stagger" className="mt-6 grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4">
        {SERVICES.map((s) => (
          <div key={s.name} className="group">
            <p className="flex h-9 items-center gap-2.5 text-2xl font-bold tracking-tight text-dark">
              {/* Small fixed artwork: nothing for the image optimiser to do. */}
              <Image
                src={s.src}
                alt={s.icon ? "" : s.name}
                width={s.icon ? 32 : 110}
                height={32}
                unoptimized
                className={`object-contain object-left grayscale transition-[filter] duration-300 group-hover:grayscale-0 ${s.icon ? "h-8 w-8 rounded-md" : "h-7 w-auto max-w-[130px]"}`}
              />
              {s.icon && s.name}
            </p>
            <p className="mt-2 text-sm text-body">{s.job}</p>
          </div>
        ))}
      </Reveal>
    </div>
  );
}

/* ---- The usual way against Haytcharr. Describes habits, never a named competitor. ---- */
const COMPARE = [
  ["Paying 25 workers", "25 separate transfers", "One click"],
  ["Bank transfer charges", "Often charged each time", "₦0, we pay them"],
  ["A worker needs money mid-month", "They borrow from you or a loan app", "They collect what they earned, free"],
  ["Tax and pension", "Worked out by hand or in Excel", "Worked out for you"],
  ["“Did everybody get paid?”", "Search through your bank alerts", "One list, one tick each"],
] as const;

export function Compare() {
  return (
    <Cascade>
      <table className="w-full text-left text-base lg:text-lg">
        <thead className="max-md:sr-only">
          <tr className="text-dark">
            <th className="w-[28%] pb-4 font-normal text-body">What you need to do</th>
            <th className="w-[36%] pb-4 pl-6 font-medium">The usual way</th>
            <th className="bg-brand-soft px-6 py-4 font-semibold">With Haytcharr</th>
          </tr>
        </thead>
        <tbody>
          {COMPARE.map(([need, usual, ours], i) => (
            <tr key={need} style={{ "--d": `${i * 130}ms` } as React.CSSProperties} className="item border-t border-line max-md:mb-6 max-md:block max-md:border-dark">
              <th scope="row" className="py-5 pr-4 font-semibold text-dark max-md:block max-md:pb-2">{need}</th>
              <td className="py-5 text-body max-md:block max-md:py-2 md:pl-6">
                <span className="flex gap-3">
                  <X size={20} className="mt-1 shrink-0 text-muted" aria-hidden="true" />
                  <span><span className="sr-only">The usual way: </span>{usual}</span>
                </span>
              </td>
              <td className="bg-brand-soft px-6 py-5 font-medium text-dark max-md:block max-md:px-4 max-md:py-3">
                <span className="flex gap-3">
                  <Check size={20} strokeWidth={3} className="tick-in mt-1 shrink-0 text-brand-dark" aria-hidden="true" />
                  <span><span className="sr-only">With Haytcharr: </span>{ours}</span>
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Cascade>
  );
}

/* ---- The receipt: every line of the sum, in the order you would do it by hand. ---- */
const whole = (kobo: number) => formatNaira(kobo).replace(/\.00$/, "");
const SLICES = ["On the first ₦5 million", "On the next ₦15 million", "On everything above ₦20 million"];

export function Receipt({ count, salaryKobo }: { count: number; salaryKobo: number }) {
  const total = count * salaryKobo;
  const fee = payrollFee(total);
  const rows = [
    ...fee.lines.map((line, i) => ({ key: SLICES[i], sign: "+", label: "Our fee", how: `${SLICES[i]}: ₦${line.bps / 10} for every ₦1,000`, value: line.fee, show: line.amount > 0 })),
    { key: "rebate", sign: "−", label: "Early discount", how: "25% off when money is in your wallet before payday", value: fee.rebate, show: fee.rebate > 0 },
  ].filter((row) => row.show);

  return (
    <Cascade className="border border-line bg-white p-4 text-dark sm:p-5">
      <p className="text-base font-semibold">How it adds up</p>
      <dl className="mt-3 text-base">
        <div className="item flex items-start justify-between gap-4 border-t border-line py-3">
          <dt>
            <span className="font-medium">Salaries for your workers</span>
            <span className="block text-sm text-body">{count} {count === 1 ? "worker" : "workers"} × {whole(salaryKobo)} each</span>
          </dt>
          <dd className="whitespace-nowrap font-semibold tabular-nums">{whole(total)}</dd>
        </div>
        {rows.map((row) => (
          <div key={row.key} className="item flex items-start justify-between gap-4 border-t border-line py-3">
            <dt>
              <span className="font-medium">{row.label}</span>
              <span className="block text-sm text-body">{row.how}</span>
            </dt>
            <dd className="whitespace-nowrap font-semibold tabular-nums">{row.sign} <Tween value={row.value} format={whole} /></dd>
          </div>
        ))}
        <div className="item flex items-start justify-between gap-4 border-t border-line py-3">
          <dt>
            <span className="font-medium">Bank transfer charges</span>
            <span className="block text-sm text-body">We pay these for you</span>
          </dt>
          <dd className="whitespace-nowrap font-semibold">+ ₦0</dd>
        </div>
        <div className="item flex items-baseline justify-between gap-4 border-t-2 border-dark pt-4 text-lg font-bold sm:text-xl">
          <dt>Everything you need for payday</dt>
          <dd key={total} className="sum whitespace-nowrap tabular-nums"><Tween value={total + fee.preFundedFee} format={whole} /></dd>
        </div>
      </dl>
      <p className="mt-3 text-sm text-body">If workers collect pay early, you pay 1% of what they collect. They pay nothing.</p>
    </Cascade>
  );
}

/* ---- What we do differently. Other payroll apps also offer early pay, so never claim to be the only one:
   the difference is that the worker is not charged. The public PaidHR page shows a transaction fee on worker requests (read 2027-01-01). ---- */
const LOOP = [
  ["On the 15th", "₦10,000", "Tunde collects some of his ₦70,000 early. No fee."],
  ["On payday", "₦60,000", "We send him what is left. You do no sums."],
  ["After payday", "₦0 owed", "Nobody chases anybody. It is settled."],
] as const;

export function WhyFree() {
  const [ref, seen] = useSeen<HTMLOListElement>(0.35);
  return (
    <>
      <ol ref={ref} data-amounts data-seen={seen || undefined} className="grid gap-8 md:grid-cols-3 md:gap-0">
        {LOOP.map(([when, amount, what], i) => (
          <li key={when} className="relative border-dark pt-6 max-md:border-t md:pr-10">
            <span className={`absolute left-0 top-0 h-px w-full origin-left bg-dark transition-transform duration-700 max-md:hidden ${seen ? "" : "scale-x-0"}`} style={{ transitionDelay: `${i * 450}ms` }} aria-hidden="true" />
            <p className="text-base text-body">{when}</p>
            <p style={{ "--d": `${i * 450 + 200}ms` } as React.CSSProperties} className="amount mt-2 text-4xl font-semibold tabular-nums tracking-tight text-dark lg:text-5xl">{amount}</p>
            <p className="mt-3 max-w-[34ch] text-lg leading-snug text-body">{what}</p>
          </li>
        ))}
      </ol>
      <Reveal kind="stagger" className="mt-14 grid gap-8 border-t border-line pt-8 md:grid-cols-3 md:gap-10">
        {[
          ["Workers pay ₦0", "Some early pay services take a fee from the worker. We never do."],
          ["No charge per worker", "No monthly subscription. You pay a small fee only when salaries go out."],
          ["Proof of every payment", "Once a payment is recorded, it cannot be edited. You can always show who was paid."],
        ].map(([title, body]) => (
          <div key={title}>
            <p className="text-xl font-semibold tracking-tight text-dark">{title}</p>
            <p className="mt-2 max-w-[38ch] text-base leading-relaxed text-body">{body}</p>
          </div>
        ))}
      </Reveal>
    </>
  );
}
