"use client";

import { Menu, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useSession } from "@/stores/auth";
import { NavList, Sidebar } from "./sidebar";

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { ready, session } = useSession();
  const [open, setOpen] = useState(false);

  // Everything inside the app needs a signed-in person who has set their own password.
  useEffect(() => {
    if (!ready) return;
    if (!session) router.replace("/sign-in");
    else if (session.role === "worker") router.replace("/worker");
    else if (session.mustChangePassword) router.replace("/set-password");
  }, [ready, session, router]);

  // Esc closes the mobile menu.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!ready || !session || session.mustChangePassword || session.role === "worker") return null;

  return (
    <div className="min-h-screen lg:flex lg:gap-6 lg:p-4">
      <Sidebar />

      {/* Phone top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line/70 bg-white px-4 lg:hidden">
        <span className="text-sm font-bold">Prometheus</span>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          aria-expanded={open}
          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg hover:bg-brand-soft"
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
              <span className="text-sm font-bold">Prometheus</span>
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

      <main className="min-w-0 flex-1 px-4 py-6 lg:px-0 lg:py-2">{children}</main>
    </div>
  );
}
