export function LogoMark({ className = "h-7 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 34 28" className={className} fill="currentColor" aria-hidden="true">
      <path d="M8 1h24l-3 5H5z" />
      <path d="M4 9h24l-3 5H1z" opacity=".8" />
      <path d="M8 17h20l-3 5H5z" opacity=".6" />
      <path d="M2 24h14l-2 4H0z" opacity=".4" />
    </svg>
  );
}

export function Logo({ showName = true }: { showName?: boolean }) {
  return (
    <div className="flex items-center gap-2 text-ink">
      <LogoMark />
      {showName && <span className="text-xl font-bold tracking-tight">Prometheus</span>}
    </div>
  );
}
