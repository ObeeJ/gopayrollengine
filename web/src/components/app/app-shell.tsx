"use client";

import { LogOut, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BarChart3, CreditCard, Home, UserCircle } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth, useSession } from "@/stores/auth";
import { NavList, Sidebar } from "./sidebar";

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
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!ready || !session || session.mustChangePassword || session.role === "worker") return null;

  return (
    <div className="min-h-screen bg-canvas lg:flex">
      <Sidebar />

      {/* Phone top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-white px-4 py-3 lg:hidden">
        <Link href="/" className="inline-flex items-center">
          <Logo />
        </Link>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          aria-expanded={open}
          className="grid h-10 w-10 cursor-pointer place-items-center rounded-lg border border-line bg-white text-ink hover:border-brand-line hover:bg-brand-soft/50"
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
            <div className="mt-auto border-t border-line pt-3">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  signOut();
                  router.replace("/sign-in");
                }}
                className="flex h-10 w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 text-sm font-semibold text-body hover:bg-brand-soft"
              >
                <LogOut size={16} aria-hidden="true" />
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="min-w-0 flex-1 px-4 pb-24 pt-5 lg:px-8 lg:py-7 lg:pb-10">{children}</main>

      {/* Docked mobile bottom bar (no-slop-ui: solid white, 1px hairline border, no heavy glassmorphic shadow) */}
      <nav aria-label="Quick links" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white lg:hidden">
        <ul className="mx-auto flex max-w-md items-center justify-around px-2 py-2">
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
