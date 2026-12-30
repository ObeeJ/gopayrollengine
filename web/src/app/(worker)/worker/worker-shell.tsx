"use client";

import { LogOut } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Logo } from "@/components/ui/logo";
import { useAuth, useSession } from "@/stores/auth";

// The sign-in page lives under /worker too, so it is exempt from the guard.
export function WorkerShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const { ready, session } = useSession();
  const signOut = useAuth((s) => s.signOut);
  const onPublicWorkerAuth = path.startsWith("/worker/sign-in") || path.startsWith("/worker/join");

  useEffect(() => {
    if (!ready || onPublicWorkerAuth) return;
    if (!session || session.role !== "worker") router.replace("/worker/sign-in");
  }, [ready, session, onPublicWorkerAuth, router]);

  if (onPublicWorkerAuth) return <>{children}</>;
  if (!ready || session?.role !== "worker") return null;

  return (
    <div className="mx-auto min-h-screen max-w-3xl px-4 pb-16">
      <header className="flex h-16 items-center justify-between">
        <Logo />
        <button
          type="button"
          onClick={() => { signOut(); router.replace("/worker/sign-in"); }}
          className="flex h-10 cursor-pointer items-center gap-2 rounded-lg px-3 text-sm font-semibold text-body hover:bg-brand-soft"
        >
          <LogOut size={16} aria-hidden="true" /> Sign out
        </button>
      </header>
      <main className="rise">{children}</main>
    </div>
  );
}
