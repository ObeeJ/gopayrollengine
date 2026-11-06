// Decorative panel: a light, grainy surface with a gently tilted card, in the
// same spirit as the Topnorch landing page. The figures are illustrative
// artwork, not live data, so the whole thing is hidden from assistive tech.
export function HeroPanel({ title, body }: { title: string; body: string }) {
  return (
    <div
      aria-hidden="true"
      className="relative hidden h-full min-h-[640px] flex-col items-center justify-center overflow-hidden bg-[#f2f4f7] px-10 lg:flex"
    >
      <div className="paper-grain absolute inset-0" />
      <div className="relative w-full max-w-[460px] -rotate-[2.5deg]">
        <div className="animate-float rounded-[28px] border border-line/80 bg-white p-7 shadow-[0_30px_60px_-30px_rgb(8_47_73/0.35)]">
          <div className="flex items-center justify-between border-b border-dashed border-line pb-4 text-[11px] font-semibold uppercase tracking-wider text-body">
            <span>Payroll ready</span>
            <span className="text-ink">PAY-2026-1106</span>
          </div>
          <p className="mt-6 text-2xl font-bold tracking-tight text-ink">November salaries</p>
          <p className="mt-1 text-sm font-light text-body">48 people · Wednesday, 6 Nov</p>
          <div className="mt-6 flex items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-brand-soft">
              <div className="h-full w-[94%] rounded-full bg-brand" />
            </div>
            <span className="text-sm text-body">94% paid</span>
          </div>
          <div className="mt-5 flex flex-wrap gap-2 text-xs">
            <span className="rounded-full border border-line px-3 py-1">45 paid</span>
            <span className="rounded-full border border-line px-3 py-1">1 failed, reason shown</span>
            <span className="rounded-full border border-line px-3 py-1">2 to check</span>
          </div>
          <div className="mt-6 flex h-12 items-center justify-center rounded-full bg-[#7dc3ea] text-base font-semibold text-white">
            ₦58,144,000 sent
          </div>
          <p className="mt-4 text-center text-xs text-body">Every salary ends in a clear state.</p>
        </div>
      </div>

      <div className="relative mt-12 max-w-[460px] text-center">
        <p className="text-2xl font-bold leading-snug tracking-tight text-ink">{title}</p>
        <p className="mt-3 text-sm font-light leading-relaxed text-body">{body}</p>
      </div>
    </div>
  );
}
