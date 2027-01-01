import { Mail } from "lucide-react";
import Link from "next/link";
import { HomeLogo } from "@/components/ui/logo";
import { HELP_EMAIL } from "@/lib/contact";
import { AuthScene, type Scene } from "./auth-scene";

export const AUTH_TITLE = "text-[40px] font-bold leading-[1.02] tracking-[-0.04em] text-dark sm:text-5xl";

const DOORS = [
  ["business", "/sign-in", "I run a business"],
  ["worker", "/worker/sign-in", "I am a worker"],
] as const;

/** Every screen before sign-in: the form on the left, and on wide screens a moving picture of what is waiting inside. */
export function AuthShell({ children, scene, who }: { children: React.ReactNode; scene: Scene; who?: "business" | "worker" }) {
  return (
    <div className="grain-bg grid min-h-screen grid-cols-1 bg-white lg:grid-cols-2">
      <div className="flex min-h-screen min-w-0 flex-col px-5 py-6 sm:px-8 lg:px-16 xl:px-24">
        <header>
          <HomeLogo />
        </header>
        <main className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[420px]">
            {who && (
              <nav aria-label="Choose your login" className="relative mb-9 grid grid-cols-2 border border-line bg-white p-1">
                <span className={`door absolute inset-y-1 left-1 w-[calc(50%-4px)] bg-dark ${who === "worker" ? "translate-x-full" : ""}`} aria-hidden="true" />
                {DOORS.map(([key, href, label]) => (
                  <Link key={key} href={href} aria-current={who === key ? "true" : undefined} className={`relative grid min-h-11 place-items-center text-sm font-semibold ${who === key ? "text-white" : "text-dark hover:text-brand-dark"}`}>
                    {label}
                  </Link>
                ))}
              </nav>
            )}
            <div className="page-in">{children}</div>
          </div>
        </main>
        <footer className="flex flex-wrap items-center justify-between gap-x-6 text-sm text-body">
          <span>© 2027 Haytcharr</span>
          <a href={`mailto:${HELP_EMAIL}`} className="inline-flex min-h-11 items-center gap-2 hover:underline">
            <Mail size={16} aria-hidden="true" />
            {HELP_EMAIL}
          </a>
        </footer>
      </div>
      <AuthScene scene={scene} />
    </div>
  );
}
