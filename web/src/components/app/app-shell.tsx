"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, CreditCard, Home, UserCircle } from "lucide-react";
import { LogoMark, Logo } from "@/components/ui/logo";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useSession } from "@/stores/auth";
import { NavList, Sidebar } from "./sidebar";

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const { ready, session } = useSession();
  const [open, setOpen] = useState(false);

  // TODO(auth): wire this back before shipping. The app must only open for a signed-in
  // person who has set their own password:
  //   useEffect(() => {
  //     if (!ready) return;
  //     if (!session) router.replace("/sign-in");
  //     else if (session.role === "worker") router.replace("/worker");
  //     else if (session.mustChangePassword) router.replace("/set-password");
  //   }, [ready, session, router]);
  void ready; void session; void router;

  // Esc closes the mobile menu.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // TODO(auth): wire this back: if (!ready || !session || session.mustChangePassword || session.role === "worker") return null;

  return (
    <div className="min-h-screen bg-canvas lg:flex lg:gap-6 lg:p-4">
      <Sidebar />

      {/* Phone top bar: same as Topnorch's mobile dashboard (blurred, gradient badge) */}
      <header className="sticky top-0 z-30 flex items-center justify-between bg-canvas/90 px-5 py-3.5 backdrop-blur-md lg:hidden">
        <div className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-[#38BDF8] via-[#0284C7] to-[#0284C7] text-white shadow-xs">
          <LogoMark bare className="h-6 w-6" />
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          aria-expanded={open}
          className="grid h-11 w-11 cursor-pointer place-items-center rounded-full border border-line bg-white text-muted shadow-2xs hover:border-brand/50 hover:text-brand-dark"
        >
          <Menu size={20} />
        </button>
      </header>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
            className="absolute inset-0 cursor-pointer bg-black/40"
          />
          <div className="absolute inset-y-0 right-0 flex w-[280px] flex-col bg-white p-4 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <Logo />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg hover:bg-brand-soft"
              >
                <X size={20} />
              </button>
            </div>
            <NavList onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}

      <main className="min-w-0 flex-1 px-4 pb-28 pt-2 lg:px-0 lg:py-2 lg:pb-2">{children}</main>

      {/* Floating bottom bar, as on Topnorch's phone dashboard */}
      <nav aria-label="Quick links" className="fixed bottom-4 left-1/2 z-30 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 lg:hidden">
        <ul className="flex items-center justify-around rounded-[32px] border-[1.5px] border-brand bg-white/95 px-2 py-2.5 shadow-2xl backdrop-blur-md sm:px-4">
          {[
            { href: "/overview", label: "Overview", icon: Home },
            { href: "/payroll", label: "Payroll", icon: CreditCard },
            { href: "/staff", label: "Staff", icon: UserCircle },
            { href: "/insights", label: "Insights", icon: BarChart3 },
          ].map(({ href, label, icon: Icon }) => {
            const active = path === href || path.startsWith(`${href}/`);
            return (
              <li key={href}>
                <Link href={href} aria-current={active ? "page" : undefined} className="group flex min-w-0 flex-col items-center gap-1.5 px-1 py-0.5 sm:px-2">
                  <Icon size={22} strokeWidth={active ? 2.4 : 1.9} className={active ? "text-brand-dark" : "text-[#4B5563] group-hover:text-ink"} aria-hidden="true" />
                  <span className={`text-xs ${active ? "font-semibold text-brand-dark" : "font-medium text-[#4B5563] group-hover:text-ink"}`}>{label}</span>
                </Link>
              </li>
            );
          })}
          <li>
            <button type="button" onClick={() => setOpen(true)} className="group flex min-w-0 cursor-pointer flex-col items-center gap-1.5 px-1 py-0.5 sm:px-2">
              <Menu size={22} strokeWidth={1.9} className="text-[#4B5563] group-hover:text-ink" aria-hidden="true" />
              <span className="text-xs font-medium text-[#4B5563] group-hover:text-ink">More</span>
            </button>
          </li>
        </ul>
      </nav>
    </div>
  );
}
