import { Footer } from "@/components/landing/footer";
import { SiteHeader } from "@/components/site/header";
import { BackToTop } from "@/components/ui/back-to-top";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="landing min-h-screen bg-white text-ink [--radius-lg:0] [--radius-xl:0]">
      <div className="read-progress" aria-hidden="true" />
      <SiteHeader />
      <main>{children}</main>
      <Footer />
      <BackToTop />
    </div>
  );
}
