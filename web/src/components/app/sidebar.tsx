"use client";

import {
  BarChart3,
  Building2,
  CreditCard,
  Home,
  Receipt,
  Settings,
  UserCircle,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/ui/logo";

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
                className={`flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-semibold text-ink transition-colors hover:bg-brand-soft ${active ? "bg-brand-soft text-brand" : ""}`}
              >
                <Icon size={18} className="text-current" aria-hidden="true" />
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
  return (
    <aside className="sticky top-4 hidden h-[calc(100vh-2rem)] w-[250px] shrink-0 flex-col rounded-2xl border border-line/70 bg-white p-4 lg:flex">
      <p className="mb-5 px-2 text-sm font-bold">Prometheus</p>
      <NavList />
      <div className="mt-auto px-1">
        <Logo />
      </div>
    </aside>
  );
}
