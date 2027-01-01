"use client";

import { MainLink } from "@/components/ui/button";
import Link from "next/link";
import { LogoMark } from "@/components/ui/logo";
import { START_LINK } from "@/lib/contact";
import { useSeen } from "@/components/ui/motion";

const LINK = "sweep inline-block py-2 text-dark";

/** Closing ask, the few links people look for, and the name spelled out large. Each letter hops when you touch it. */
export function Footer() {
  const [ref, seen] = useSeen<HTMLParagraphElement>(0.3);
  return (
    <footer className="overflow-hidden border-t border-line bg-white">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6">
        <div className="grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr_1fr] lg:py-20">
          <div>
            <p className="max-w-[16ch] text-3xl font-semibold leading-tight tracking-tight text-dark lg:text-4xl">No worker pays to get paid.</p>
            <MainLink href={START_LINK} className="mt-6">Set up my business</MainLink>
          </div>
          <nav aria-label="On this page">
            <p className="text-sm text-body">Learn</p>
            <ul className="mt-2">
              <li><Link href="/#how" className={LINK}>How it works</Link></li>
              <li><Link href="/pricing" className={LINK}>Pricing</Link></li>
              <li><Link href="/#why" className={LINK}>Free early pay</Link></li>
            </ul>
          </nav>
          <nav aria-label="Company">
            <p className="text-sm text-body">Company</p>
            <ul className="mt-2">
              <li><Link href="/about" className={LINK}>Our story</Link></li>
              <li><Link href="/contact" className={LINK}>Contact us</Link></li>
              <li><Link href="/privacy" className={LINK}>Privacy policy</Link></li>
              <li><Link href="/terms" className={LINK}>Terms</Link></li>
            </ul>
          </nav>
          <nav aria-label="Log in">
            <p className="text-sm text-body">Log in</p>
            <ul className="mt-2">
              <li><Link href="/sign-in" className={LINK}>Business login</Link></li>
              <li><Link href="/worker/sign-in" className={LINK}>Worker login</Link></li>
            </ul>
          </nav>
          <div>
            <p className="text-sm text-body">Need help?</p>
            <a href="mailto:help@haytcharr.com" className={`${LINK} mt-2`}>help@haytcharr.com</a>
          </div>
        </div>

        <p ref={ref} data-seen={seen || undefined} className="big-name flex items-baseline justify-center font-extrabold leading-[0.8] text-dark" aria-hidden="true">
          <LogoMark className="mr-[0.14em] h-[0.72em] w-[0.72em] shrink-0" />
          {[..."haytcharr"].map((ch, i) => (
            <span key={i} style={{ "--d": `${i * 60}ms` } as React.CSSProperties}>
              <span className={`hop ${i === 8 ? "text-accent" : i > 5 ? "text-brand" : ""}`}>{ch}</span>
            </span>
          ))}
        </p>

        <div className="flex flex-col gap-2 border-t border-line pb-24 pt-6 text-sm text-body md:flex-row md:pb-6 md:pr-20 md:justify-between">
          <p>© 2027 Haytcharr</p>
          <p className="max-w-3xl md:text-right">Names and amounts are examples. Photos by Nappy, not customers. Logos belong to their owners. Voice made with Piper from <a className="underline" href="https://www.openslr.org/109/">Cori Samuel’s LibriVox recordings (Hi-Fi TTS, CC BY 4.0)</a>.</p>
        </div>
      </div>
    </footer>
  );
}
