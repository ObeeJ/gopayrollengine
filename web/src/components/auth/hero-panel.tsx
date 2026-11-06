// Decorative marketing panel from the design. The figures are illustrative
// artwork, not live data, so the whole thing is hidden from assistive tech.
export function HeroPanel({ title, body }: { title: string; body: string }) {
  return (
    <div
      aria-hidden="true"
      className="relative hidden h-full min-h-[640px] flex-col items-center justify-center overflow-hidden bg-[#f2f4f7] px-10 lg:flex"
    >
      <div className="paper-grain absolute inset-0" />
      <div className="relative h-[330px] w-full max-w-[640px]">
        {/* chart frame */}
        <div className="absolute inset-x-14 top-12 bottom-8 rounded-sm bg-brand/15" />
        <div className="absolute inset-x-[72px] top-[70px] bottom-14 rounded-2xl bg-white shadow-[0_20px_40px_-24px_rgb(8_47_73/0.3)]">
          <svg viewBox="0 0 420 170" className="h-full w-full p-3">
            <g fill="none" strokeWidth="1.6" strokeLinejoin="round">
              <polyline stroke="#7dd3fc" points="0,60 40,52 80,56 120,42 160,50 200,36 240,44 280,30 320,38 360,26 420,12" />
              <polyline stroke="#bae6fd" points="0,95 60,92 120,96 180,88 240,84 300,86 360,76 420,66" />
              <polyline stroke="#0284c7" points="0,150 50,140 100,126 150,132 200,138 250,118 300,124 350,104 420,88" />
            </g>
            <g fontSize="11" fontWeight="600" fill="#475467">
              {["Jan", "Mar", "May", "Jul", "Sep"].map((m, i) => (
                <text key={m} x={10 + i * 62} y="166">{m}</text>
              ))}
            </g>
          </svg>
        </div>
        {/* salary account card */}
        <div className="absolute left-4 top-0 w-[310px] animate-float rounded-2xl border border-line/70 bg-white p-5 shadow-[0_24px_48px_-24px_rgb(8_47_73/0.35)]">
          <p className="text-sm font-semibold text-ink">Salary account</p>
          <div className="mt-4 flex items-center justify-between">
            <div>
              <p className="text-4xl font-bold tracking-tight text-ink">₦288k</p>
              <p className="mt-3 text-sm font-bold text-brand">
                ↗ 20% <span className="font-semibold text-ink">vs last month</span>
              </p>
            </div>
            <svg viewBox="0 0 90 90" className="h-[88px] w-[88px]">
              <circle cx="45" cy="45" r="36" fill="none" stroke="#bae6fd" strokeWidth="10" />
              <circle cx="45" cy="45" r="36" fill="none" stroke="#0284c7" strokeWidth="10"
                strokeDasharray="70 226" strokeDashoffset="-20" transform="rotate(-90 45 45)" />
            </svg>
          </div>
        </div>
        {/* total card */}
        <div className="absolute bottom-0 right-0 w-[240px] animate-float rounded-2xl border border-line/70 bg-white p-5 shadow-[0_24px_48px_-24px_rgb(8_47_73/0.35)] [animation-delay:-3.5s]">
          <p className="text-3xl font-bold tracking-tight text-ink">₦58,144,000</p>
          <p className="mt-3 text-sm font-bold text-brand">↗ ₦2,264,000 (+14%)</p>
        </div>
      </div>

      <div className="relative mt-10 max-w-[480px] text-center">
        <p className="text-2xl font-bold leading-snug tracking-tight text-ink">{title}</p>
        <p className="mt-3 text-sm font-light leading-relaxed text-body">{body}</p>
      </div>
    </div>
  );
}
