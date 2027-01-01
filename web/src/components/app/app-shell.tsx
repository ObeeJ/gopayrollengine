"use client";

import { BackToTop } from "@/components/ui/back-to-top";
import { LogOut, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BarChart3, CreditCard, Home, UserCircle } from "lucide-react";
import { HomeLogo } from "@/components/ui/logo";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth, useSession } from "@/stores/auth";
import { SetupBanner } from "./locked";
import { NavList, Sidebar } from "./sidebar";

const QUICK = [
  { href: "/overview", label: "Home", icon: Home },
  { href: "/payroll", label: "Pay", icon: CreditCard },
  { href: "/staff", label: "Staff", icon: UserCircle },
  { href: "/insights", label: "Reports", icon: BarChart3 },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const { ready, session } = useSession();
  const setToken = useAuth((s) => s.setToken);
  const signOut = useAuth((s) => s.signOut);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!ready) return;
    if (!session) router.replace("/sign-in");
    else if (session.role === "worker") router.replace("/worker");
    else if (session.mustChangePassword) router.replace("/set-password");
  }, [ready, session, router]);

  // Keep long employer sessions alive via POST /api/v1/auth/refresh every 20 minutes.
  useEffect(() => {
    if (!ready || !session || session.role === "worker" || session.mustChangePassword) return;
    const id = window.setInterval(() => {
      void api<{ token?: string }>("/auth/refresh", { method: "POST", body: {}, handle401: true })
        .then((r) => {
          if (r?.token) setToken(r.token, false);
        })
        .catch(() => {});
    }, 20 * 60 * 1000);
    return () => window.clearInterval(id);
  }, [ready, session, setToken]);

  // Esc closes the mobile menu.
  useEffect(() => {
    if (!open) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden"; // the page behind must not scroll
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!ready || !session || session.mustChangePassword || session.role === "worker") return null;

  const current = QUICK.findIndex(({ href }) => path === href || path.startsWith(`${href}/`));

  return (
    <div className="min-h-screen bg-canvas lg:flex">
      <Sidebar />

      {/* Phone top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-white px-4 py-3 lg:hidden">
        <HomeLogo />
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          aria-expanded={open}
          className="grid h-11 w-11 cursor-pointer place-items-center rounded-lg border border-line bg-white text-ink hover:border-brand-line hover:bg-brand-soft/50"
        >
          <Menu size={19} />
        </button>
      </header>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
            className="absolute inset-0 animate-fade cursor-pointer bg-black/40"
          />
          <div className="absolute inset-y-0 right-0 drawer-in flex w-[min(300px,86vw)] flex-col overflow-y-auto bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <HomeLogo />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
                className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg hover:bg-brand-soft"
              >
                <X size={20} />
              </button>
            </div>
            <NavList onNavigate={() => setOpen(false)} />
            <div className="mt-auto border-t border-line pt-3">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  signOut();
                  router.replace("/sign-in");
                }}
                className="flex h-12 w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 text-sm font-semibold text-body hover:bg-brand-soft"
              >
                <LogOut size={16} aria-hidden="true" />
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="min-w-0 flex-1 px-4 pb-24 pt-5 lg:px-8 lg:py-7 lg:pb-10">
        <SetupBanner />
        {children}
      </main>
      <BackToTop className="bottom-[calc(5.25rem+env(safe-area-inset-bottom))] lg:bottom-6" />

      {/* Docked mobile bottom bar (no-slop-ui: solid white, 1px hairline border, no heavy glassmorphic shadow) */}
      <nav aria-label="Quick links" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        <ul className="relative mx-auto grid max-w-md grid-cols-5">
          {/* one marker that springs to the page you are on ("More" covers the rest) */}
          <span
            aria-hidden="true"
            className="absolute left-0 top-0 h-[3px] w-1/5 bg-brand-dark transition-transform duration-700 ease-(--spring)"
            style={{ transform: `translateX(${(current < 0 ? QUICK.length : current) * 100}%)` }}
          />
          {QUICK.map(({ href, label, icon: Icon }, i) => (
            <li key={href}>
              <Link href={href} aria-current={i === current ? "page" : undefined} className={`flex min-h-16 flex-col items-center justify-center gap-1 text-xs ${i === current ? "font-semibold text-brand-dark" : "font-medium text-body"}`}>
                <Icon key={String(i === current)} size={22} strokeWidth={i === current ? 2.4 : 1.9} className={i === current ? "tick" : ""} aria-hidden="true" />
                {label}
              </Link>
            </li>
          ))}
          <li>
            <button type="button" onClick={() => setOpen(true)} className={`flex min-h-16 w-full cursor-pointer flex-col items-center justify-center gap-1 text-xs ${current < 0 ? "font-semibold text-brand-dark" : "font-medium text-body"}`}>
              <Menu size={22} strokeWidth={1.9} aria-hidden="true" />
              More
            </button>
          </li>
        </ul>
      </nav>
    </div>
  );
}
