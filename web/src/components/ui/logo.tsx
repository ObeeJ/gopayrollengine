export function LogoMark({ className = "h-7 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 34 28" className={className} fill="currentColor" aria-hidden="true">
      <path d="M7 0h8l-3.5 28h-8z" />
      <path d="M22 0h8l-3.5 28h-8z" opacity=".85" />
      <path d="M8.5 10.5h18l-.7 6h-18z" opacity=".55" />
    </svg>
  );
}

export function Logo({ showName = true }: { showName?: boolean }) {
  return (
    <div className="flex items-center gap-2 text-ink">
      <LogoMark />
      {showName && <span className="text-xl font-bold tracking-tight">Haytcharr</span>}
    </div>
  );
}
