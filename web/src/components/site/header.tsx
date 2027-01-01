import Link from "next/link";
import { HomeLogo } from "@/components/ui/logo";
import { SayIt } from "@/components/ui/say-it";

/** Top bar of every public page. */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 h-16 bg-white">
      <div className="mx-auto grid h-full max-w-[1440px] grid-cols-[1fr_auto] items-center px-4 sm:px-6 lg:grid-cols-3">
        <div className="flex items-center gap-1">
          <HomeLogo />
          <SayIt compact />
        </div>
        <nav aria-label="Primary" className="hidden items-center justify-center gap-7 text-sm text-dark lg:flex">
          <Link href="/#how" className="sweep">How it works</Link>
          <Link href="/pricing" className="sweep">Pricing</Link>
          <Link href="/#why" className="sweep">Free early pay</Link>
          <Link href="/about" className="sweep">Our story</Link>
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
  );
}
