"use client";

import {
  BarChart3,
  Building2,
  CreditCard,
  Home,
  LogOut,
  Receipt,
  Settings,
  UserCircle,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Logo } from "@/components/ui/logo";
import { useAuth, useSession } from "@/stores/auth";

export const NAV = [
  { href: "/overview", label: "Overview", icon: Home },
  { href: "/payroll", label: "Payroll", icon: CreditCard },
  { href: "/staff", label: "Staff", icon: UserCircle },
  { href: "/policy", label: "Policy & Funding", icon: Building2 },
  { href: "/insights", label: "Insights", icon: BarChart3 },
  { href: "/billing", label: "Billing", icon: Receipt },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <nav aria-label="Main">
      <ul className="space-y-1">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = path === href || path.startsWith(`${href}/`);
          return (
            <li key={href}>
              <Link
                href={href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={`flex h-9 items-center gap-2.5 rounded-md border-l-2 px-3 text-sm font-medium transition-colors ${
                  active
                    ? "border-brand bg-brand-soft/75 font-semibold text-brand-dark"
                    : "border-transparent text-body hover:bg-surface hover:text-ink"
                }`}
              >
                <Icon size={17} className="shrink-0 text-current" aria-hidden="true" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function Sidebar() {
  const router = useRouter();
  const { session } = useSession();
  const signOut = useAuth((s) => s.signOut);
  return (
    <aside className="sticky top-0 hidden h-screen w-[244px] shrink-0 flex-col border-r border-line bg-white px-3 py-5 lg:flex">
      <div className="mb-6 px-2.5">
        <Link href="/" className="inline-flex items-center">
          <Logo />
        </Link>
      </div>
      <NavList />
      <div className="mt-auto space-y-3 border-t border-line px-2.5 pt-4">
        {session && (
          <button
            type="button"
            onClick={() => {
              signOut();
              router.replace("/sign-in");
            }}
            className="flex h-8 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-xs font-semibold text-body hover:bg-brand-soft/60 hover:text-dark"
          >
            <LogOut size={14} aria-hidden="true" />
            Sign out ({session.role})
          </button>
        )}
        <div>
          <p className="text-xs font-bold text-dark">Safe Staff Pay</p>
          <p className="mt-0.5 text-xs text-muted">₦0 fee to your workers</p>
        </div>
      </div>
    </aside>
  );
}
