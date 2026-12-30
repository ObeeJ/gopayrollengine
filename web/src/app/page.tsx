import Link from "next/link";
import {
  ArrowRight,
  Banknote,
  Building2,
  Check,
  CheckCircle2,
  FileSpreadsheet,
  Handshake,
  Lock,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import { GrassrootsCalculator } from "@/components/landing/grassroots-calculator";
import { Logo } from "@/components/ui/logo";

const SAMPLE_STAFF_PAYDAY = [
  {
    name: "Chinedu (Shop Supervisor)",
    detail: "₦80,000 salary · took ₦15,000 early (₦0 fee)",
    paidToday: "₦65,000",
  },
  {
    name: "Amina (Cashier)",
    detail: "₦70,000 salary · ₦0 government tax by law",
    paidToday: "₦70,000",
  },
  {
    name: "Musa (Dispatch Rider · Hourly)",
    detail: "₦72,000 for approved hours · took ₦10,000 early",
    paidToday: "₦62,000",
  },
] as const;

const WORKFLOW_STEPS = [
  {
    step: "STEP 1 · ADD YOUR PEOPLE",
    title: "Type their names or upload your Excel list",
    body: "Whether you have 4 shop helpers, 25 school teachers, or 200 factory staff — add them one by one or upload your list in 10 seconds.",
  },
  {
    step: "STEP 2 · MID-MONTH HELP (₦0 FEE)",
    title: "Workers collect money they already worked for",
    body: "No more mid-month begging on WhatsApp or loan-shark apps. Staff can only take a safe slice of days already worked, at zero fee.",
  },
  {
    step: "STEP 3 · ONE-CLICK PAYDAY",
    title: "Everyone gets paid, and early pay is deducted automatically",
    body: "Press Run Payroll once. We subtract any early pay automatically, send salaries straight to every Nigerian bank, and cover the bank transfer charges.",
  },
] as const;

const MUTUAL_BENEFITS = [
  {
    icon: Building2,
    who: "FOR THE BUSINESS OWNER",
    title: "Just ₦9 per ₦1,000 of salaries (1.20% → 0.90%)",
    body: "Put salary money in your wallet early and get 25% off our fee — paying just ₦9 per ₦1,000. Bank transfer charges are free, and you never lose money on staff advances.",
  },
  {
    icon: FileSpreadsheet,
    who: "FOR MANAGERS & ADMIN",
    title: "Simple words — no accounting headache",
    body: "No confusing banking grammar. Upload an Excel list, approve daily/hourly shifts on your phone, and download ready-made tax & pension sheets in one click.",
  },
  {
    icon: Users,
    who: "FOR EVERY WORKER",
    title: "Collect early pay for free — not a loan",
    body: "Zero interest, zero charges, zero embarrassment. Plus workers earning around ₦70,000/month keep 100% tax-free pay under Nigeria's ₦800k/year tax law.",
  },
  {
    icon: Handshake,
    who: "FOR ACCOUNTANTS & COMMUNITY AGENTS",
    title: "Earn 15% every month for helping shops join",
    body: "Bookkeepers, POS/market union secretaries, and HR helpers earn 15% of our fee every single month for every local business, school, or clinic they bring.",
  },
] as const;

const ENGINE_GUARANTEES = [
  {
    icon: Wallet,
    title: "Dedicated bank wallet in your business name",
    body: "Your salary money sits in your own Monnify-powered bank account — never mixed with anyone else's money.",
  },
  {
    icon: Lock,
    title: "No double payment, no forgotten IOUs",
    body: "Every kobo is tracked automatically. If a worker took ₦15,000 mid-month, the system deducts that exact ₦15,000 on payday without fail.",
  },
  {
    icon: ShieldCheck,
    title: "Follows Nigerian Labour & Tax Law automatically",
    body: "Built-in 1/3 safe limit so workers never drain their whole salary early, plus automatic Nigeria Tax Act (₦0 tax under ₦800k/year) sheets.",
  },
  {
    icon: Banknote,
    title: "Savings, bill reminders & emergency gifts",
    body: "Workers can save a small slice each payday, see which bills fall before payday, or receive a one-off emergency gift from their boss.",
  },
] as const;

const PRICING_TIERS = [
  {
    name: "Small & Growing Shops",
    tag: "UP TO ₦5M MONTHLY SALARIES",
    price: "1.20%",
    cadence: "(₦9 per ₦1,000 when pre-funded)",
    description: "Drops to 0.90% (₦9 per ₦1,000) when you fund your salary wallet early. Bank transfer charges are 100% free.",
    features: [
      "No fixed monthly fee per worker",
      "Easy Excel staff upload or 1-by-1 add",
      "Automatic PAYE tax & pension sheet",
      "Workers pay ₦0 forever",
    ],
    cta: "Start paying your team",
    href: "/sign-in",
    featured: false,
  },
  {
    name: "Schools, Clinics & SMEs",
    tag: "₦5M – ₦20M · DROPS TO 0.71%",
    price: "0.95%",
    cadence: "(~₦7 per ₦1,000 when pre-funded)",
    description: "As your team grows past ₦5M, your rate drops automatically. You only pay on salaries you actually send.",
    features: [
      "25% discount when wallet is pre-funded",
      "1% employer fee on early pay (₦0 to workers)",
      "Supports monthly staff & hourly shift workers",
      "15% monthly reward for referring partners",
    ],
    cta: "Open your account",
    href: "/sign-in",
    featured: true,
  },
  {
    name: "Large Multi-Branch Teams",
    tag: "ABOVE ₦20M · DROPS TO 0.56%",
    price: "0.75%",
    cadence: "(~₦5.60 per ₦1,000 pre-funded)",
    description: "For hospitals, factories, supermarkets, and companies paying large teams across multiple branches.",
    features: [
      "Wallet safety lock so advances never overspend",
      "Hourly bank-to-wallet balance checks",
      "Separate viewer & audit logins for accountants",
      "Priority onboarding help",
    ],
    cta: "Sign in to workspace",
    href: "/sign-in",
    featured: false,
  },
] as const;

const BEFORE_AFTER = [
  {
    area: "Adding your workers",
    before: "Writing bank account numbers in notebooks or typing them into bank apps every single month.",
    after: "Enter them once (or upload your Excel list) and pay everyone with one click every month.",
  },
  {
    area: "Mid-month 'Boss, help me'",
    before: "Workers asking for urgent ₦10k on WhatsApp — easy to forget on payday, or pushing staff to loan sharks.",
    after: "Workers quietly collect money they already worked for (₦0 fee), and it comes off payday automatically.",
  },
  {
    area: "Charges & tax",
    before: "Paying ₦2,000 per worker on other apps plus bank transfer charges, and worrying about government tax math.",
    after: "Pay just ₦9 per ₦1,000 when pre-funded, zero bank transfer charges, and instant tax-free checks for junior staff.",
  },
] as const;

const FAQS = [
  {
    q: "I run a small shop / school and I am not a tech expert. Can I use this?",
    a: "Yes! Everything is written in plain everyday English. Once your workers' bank numbers are added, paying everyone at month-end takes one button click — just like sending a normal transfer.",
  },
  {
    q: "Do my workers pay any fee or interest when they collect pay early?",
    a: "Never. Your workers pay ₦0. It is not a loan — they can only collect a small part of the days they have already worked, and it is subtracted automatically on payday.",
  },
  {
    q: "How much does it cost me as the business owner?",
    a: "Only ₦12 for every ₦1,000 of salaries you send (1.20%) — and if you fund your salary wallet early, you get 25% off, so you pay just ₦9 per ₦1,000 (0.90%). We pay all the bank transfer fees for you.",
  },
  {
    q: "How can an accountant, POS agent, or market leader earn 15% with you?",
    a: "Copy your free partner link in the calculator above and help local shops, schools, or clinics get started. You earn 15% of our monthly fee for every business you support, every single month.",
  },
] as const;

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-ink">
      {/* Sticky top navigation */}
      <header className="sticky top-0 z-40 h-16 border-b border-line bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="inline-flex items-center">
            <Logo />
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-6 text-sm font-medium text-body md:flex">
            <a href="#workflow" className="hover:text-dark">How it works</a>
            <a href="#everyone-wins" className="hover:text-dark">Savings calculator</a>
            <a href="#engine" className="hover:text-dark">Safety &amp; Law</a>
            <a href="#pricing" className="hover:text-dark">Pricing</a>
            <Link href="/worker/sign-in" className="hover:text-dark">Staff login</Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/sign-in"
              className="inline-flex h-8 items-center rounded-md border border-line bg-white px-3 text-sm font-medium text-ink hover:border-brand-line hover:bg-brand-soft/40"
            >
              Sign in
            </Link>
            <Link
              href="/overview"
              className="inline-flex h-8 items-center rounded-md bg-brand px-3.5 text-sm font-semibold text-white hover:bg-brand-dark"
            >
              Open dashboard
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero band */}
        <section className="mesh-sky border-b border-line">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-22">
            <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-brand-line bg-brand-soft/85 px-3.5 py-1 text-xs font-semibold text-brand-dark">
                  <span className="h-2 w-2 rounded-full bg-brand" aria-hidden="true" />
                  Easy enough for a market shop · Strong enough for a 500-staff company
                </div>

                <h1 className="mt-5 text-4xl font-semibold tracking-[-0.035em] text-dark sm:text-5xl sm:leading-[1.08]">
                  Run payday in minutes. Let staff collect earned pay early with zero fees.
                </h1>

                <p className="mt-5 max-w-xl text-lg leading-relaxed text-body">
                  No more notebooks, stressful Excel mistakes, or mid-month WhatsApp loan requests. Pay every worker&apos;s bank account in one click — for as little as <strong>₦9 per ₦1,000</strong>, with bank transfer charges free.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Link
                    href="/sign-in"
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-brand px-6 text-sm font-semibold text-white hover:bg-brand-dark"
                  >
                    Business owner sign in
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                  <Link
                    href="/worker/sign-in"
                    className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-white px-6 text-sm font-semibold text-dark hover:border-brand-line hover:bg-brand-soft/40"
                  >
                    I am a worker (collect pay)
                  </Link>
                </div>

                <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-body">
                  <span>✓ ₦0 fee to your workers</span>
                  <span>✓ Free bank transfers</span>
                  <span>✓ Works for monthly &amp; daily/hourly staff</span>
                </div>
              </div>

              {/* Human-Friendly Salary Receipt Preview (Zero scary accounting codes!) */}
              <div className="card-surface rounded-2xl border border-line bg-white p-5 sm:p-6">
                <div className="flex items-center justify-between border-b border-line pb-4">
                  <div>
                    <p className="text-xs font-semibold text-muted">EXAMPLE PAYDAY · OLUWA STORES</p>
                    <p className="mt-0.5 text-base font-bold text-dark">December Salaries</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-dark">
                    <CheckCircle2 size={14} aria-hidden="true" />
                    All 3 Paid
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2.5">
                  <div className="rounded-lg border border-line bg-surface p-3">
                    <p className="text-[11px] font-medium text-muted">Total salaries</p>
                    <p className="mt-1 text-base font-bold tabular-nums text-dark">₦222,000</p>
                  </div>
                  <div className="rounded-lg border border-line bg-surface p-3">
                    <p className="text-[11px] font-medium text-muted">Early pay removed</p>
                    <p className="mt-1 text-base font-bold tabular-nums text-brand-dark">−₦25,000</p>
                  </div>
                  <div className="rounded-lg border border-line bg-surface p-3">
                    <p className="text-[11px] font-medium text-muted">Sent to banks</p>
                    <p className="mt-1 text-base font-bold tabular-nums text-dark">₦197,000</p>
                  </div>
                </div>

                <div className="mt-4 rounded-xl border border-line bg-canvas p-3.5">
                  <p className="mb-2 text-xs font-semibold text-muted">Who got paid today</p>
                  <ul className="divide-y divide-line">
                    {SAMPLE_STAFF_PAYDAY.map((person) => (
                      <li key={person.name} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                        <div>
                          <p className="font-semibold text-dark">{person.name}</p>
                          <p className="text-muted">{person.detail}</p>
                        </div>
                        <span className="shrink-0 rounded-md bg-white px-2.5 py-1 font-mono font-semibold tabular-nums text-dark ring-1 ring-line">
                          {person.paidToday}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-4 flex items-center justify-between text-xs text-body">
                  <span>Your fee with 25% wallet discount: <strong>₦1,998</strong> (Transfers free)</span>
                  <a href="#everyone-wins" className="font-semibold text-brand hover:text-brand-dark">
                    Check yours →
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3-step workflow + Before/After band */}
        <section id="workflow" className="border-b border-line bg-surface py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-brand-dark">HOW IT WORKS</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-[-0.03em] text-dark">
                Simple as 1, 2, 3 — from a small shop to a big company.
              </h2>
            </div>

            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {WORKFLOW_STEPS.map((item) => (
                <article key={item.step} className="card-surface lift rounded-xl border border-line bg-white p-6">
                  <p className="text-xs font-bold tracking-wide text-brand">{item.step}</p>
                  <h3 className="mt-3 text-lg font-semibold tracking-tight text-dark">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-body">{item.body}</p>
                </article>
              ))}
            </div>

            <div className="card-surface mt-14 overflow-hidden rounded-xl border border-line bg-white">
              <div className="border-b border-line bg-canvas px-6 py-4">
                <p className="text-xs font-bold uppercase tracking-wider text-brand-dark">OLD WAY VS. HAYTCHARR</p>
                <h3 className="mt-1 text-lg font-semibold tracking-tight text-dark">
                  Stop doing painful salary math by hand every month.
                </h3>
              </div>
              <div className="divide-y divide-line">
                {BEFORE_AFTER.map((row) => (
                  <div key={row.area} className="grid gap-3 px-6 py-4 md:grid-cols-[180px_1fr_1fr] md:items-center md:gap-6">
                    <p className="text-sm font-semibold text-dark">{row.area}</p>
                    <p className="text-sm text-muted">
                      <span className="mr-2 rounded bg-danger-soft px-1.5 py-0.5 text-[11px] font-bold text-danger">OLD WAY</span>
                      {row.before}
                    </p>
                    <p className="text-sm text-ink">
                      <span className="mr-2 rounded bg-brand-soft px-1.5 py-0.5 text-[11px] font-bold text-brand-dark">HAYTCHARR</span>
                      {row.after}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 4-Way Mutual Value Moat ("Everyone Wins") + Interactive Calculator */}
        <section id="everyone-wins" className="border-b border-line bg-white py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-brand-dark">EVERYONE BENEFITS</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-[-0.03em] text-dark">
                Fair for the boss, easy for the manager, free for workers, rewarding for local partners.
              </h2>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2">
              {MUTUAL_BENEFITS.map(({ icon: Icon, who, title, body }) => (
                <article key={who} className="card-surface lift rounded-xl border border-line bg-surface p-6">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-soft text-brand">
                      <Icon size={18} aria-hidden="true" />
                    </div>
                    <p className="text-xs font-bold tracking-wide text-brand-dark">{who}</p>
                  </div>
                  <h3 className="mt-4 text-lg font-semibold tracking-tight text-dark">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-body">{body}</p>
                </article>
              ))}
            </div>

            <div className="mt-12">
              <GrassrootsCalculator />
            </div>
          </div>
        </section>

        {/* Polarity-flipped deep navy showcase band (#082f49) */}
        <section id="engine" className="bg-dark py-20 text-white">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-brand-line">PEACE OF MIND &amp; NIGERIAN LAW</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-[-0.03em] text-white">
                Simple on the outside. Bank-grade protection on the inside.
              </h2>
              <p className="mt-3 text-base leading-relaxed text-brand-line/90">
                You don&apos;t need to know accounting or tax law — haytcharr protects your money and keeps your business on the right side of Nigerian rules automatically.
              </p>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2">
              {ENGINE_GUARANTEES.map(({ icon: Icon, title, body }) => (
                <div
                  key={title}
                  className="rounded-xl border border-white/15 bg-white/[0.04] p-6 transition-colors hover:border-brand-line/40"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand/25 text-brand-line">
                    <Icon size={19} aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-lg font-semibold tracking-tight text-white">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-white/75">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing band */}
        <section id="pricing" className="border-b border-line bg-canvas py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-brand-dark">CLEAR, HONEST PRICING</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-[-0.03em] text-dark">
                Only pay when you pay salaries. Zero fees for your workers.
              </h2>
              <p className="mt-3 text-base text-body">
                No monthly subscription trap when business is slow. Fund your salary wallet early to get <strong>25% off</strong> (just ₦9 per ₦1,000 on your first ₦5M).
              </p>
            </div>

            <div className="mt-10 grid gap-5 lg:grid-cols-3">
              {PRICING_TIERS.map((tier) => (
                <article
                  key={tier.name}
                  className={`flex flex-col rounded-xl border p-7 ${
                    tier.featured
                      ? "border-dark bg-dark text-white shadow-lg"
                      : "card-surface border-line bg-white text-ink"
                  }`}
                >
                  <p className={`text-xs font-bold tracking-wide ${tier.featured ? "text-brand-line" : "text-brand-dark"}`}>
                    {tier.tag}
                  </p>
                  <h3 className={`mt-2 text-xl font-semibold ${tier.featured ? "text-white" : "text-dark"}`}>
                    {tier.name}
                  </h3>
                  <div className="mt-4 flex flex-wrap items-baseline gap-2">
                    <span className={`text-3xl font-semibold tracking-tight tabular-nums ${tier.featured ? "text-white" : "text-dark"}`}>
                      {tier.price}
                    </span>
                    <span className={`text-xs ${tier.featured ? "text-white/75" : "text-muted"}`}>
                      {tier.cadence}
                    </span>
                  </div>
                  <p className={`mt-3 text-sm leading-relaxed ${tier.featured ? "text-white/80" : "text-body"}`}>
                    {tier.description}
                  </p>

                  <ul className="mt-6 flex-1 space-y-2.5 text-sm">
                    {tier.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <Check
                          size={16}
                          className={`mt-0.5 shrink-0 ${tier.featured ? "text-brand-line" : "text-brand"}`}
                          aria-hidden="true"
                        />
                        <span className={tier.featured ? "text-white/90" : "text-body"}>{feat}</span>
                      </li>
                    ))}
                  </ul>

                  <Link
                    href={tier.href}
                    className={`mt-8 inline-flex h-10 items-center justify-center rounded-full px-5 text-sm font-semibold ${
                      tier.featured
                        ? "bg-white text-dark hover:bg-brand-soft"
                        : "bg-brand text-white hover:bg-brand-dark"
                    }`}
                  >
                    {tier.cta}
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* FAQ & Closing CTA */}
      <section className="border-b border-line bg-white py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <div className="text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-brand-dark">COMMON QUESTIONS</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-[-0.03em] text-dark">
              Plain answers, zero fine print.
            </h2>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {FAQS.map((item) => (
              <div key={item.q} className="card-surface rounded-xl border border-line bg-surface p-5">
                <h3 className="text-sm font-semibold text-dark">{item.q}</h3>
                <p className="mt-2 text-sm leading-relaxed text-body">{item.a}</p>
              </div>
            ))}
          </div>

          <div className="mt-14 rounded-2xl border border-brand-line bg-brand-soft/60 px-6 py-10 text-center sm:px-10">
            <h2 className="text-2xl font-semibold tracking-[-0.03em] text-dark sm:text-3xl">
              Ready to pay your workers without stress?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-body sm:text-base">
              Add your staff in minutes, let them collect earned pay at ₦0 fee, and save 25% when you fund your wallet early.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/sign-in"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-brand px-6 text-sm font-semibold text-white hover:bg-brand-dark"
              >
                Business owner sign in
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link
                href="/worker/sign-in"
                className="inline-flex h-11 items-center rounded-full border border-line bg-white px-6 text-sm font-semibold text-dark hover:border-brand-line"
              >
                Staff login
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-white py-12">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            <Logo />
            <p className="mt-2 text-xs text-muted">
              Easy, honest staff salaries &amp; zero-fee early pay for every Nigerian business.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-sm text-body">
            <Link href="/sign-in" className="hover:text-dark">Business sign in</Link>
            <Link href="/worker/sign-in" className="hover:text-dark">Staff login</Link>
            <a href="#everyone-wins" className="hover:text-dark">Earn 15% as a partner</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
