import { Mail } from "lucide-react";
import { HomeLogo } from "@/components/ui/logo";
import { HeroPanel } from "./hero-panel";

// Split layout used by every pre-login screen: form on the left, artwork on
// the right (desktop only). On phones just the logo and the form show.
export function AuthShell({
  children,
  heroTitle,
  heroBody,
}: {
  children: React.ReactNode;
  heroTitle: string;
  heroBody: string;
}) {
  return (
    <div className="grid min-h-screen grid-cols-1 bg-white lg:grid-cols-2">
      <div className="flex min-h-screen flex-col px-5 py-6 sm:px-8 lg:min-h-0 lg:px-24">
        <header>
          <HomeLogo />
        </header>
        <main className="flex flex-1 items-center justify-center py-10">
          <div className="page-in w-full max-w-[400px]">{children}</div>
        </main>
        <footer className="hidden items-center justify-between text-sm text-body lg:flex">
          <span>© Haytcharr 2027</span>
          <a href="mailto:help@haytcharr.com" className="flex items-center gap-2 hover:underline">
            <Mail size={16} aria-hidden="true" />
            help@haytcharr.com
          </a>
        </footer>
      </div>
      <HeroPanel title={heroTitle} body={heroBody} />
    </div>
  );
}
