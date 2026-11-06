/** Rounded badge with three slanted bars that climb: money moving up, on time. */
export function LogoMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#0284c7" />
      <g fill="#fff" strokeLinejoin="round">
        <path d="M8 22.5 14 22.5 15.6 19.5 9.6 19.5z" opacity=".55" />
        <path d="M10.4 17.6 17.4 17.6 19 14.6 12 14.6z" opacity=".8" />
        <path d="M13.2 12.7 21.8 12.7 23.6 9.5 15 9.5z" />
      </g>
    </svg>
  );
}

/** Haytcharr, with the first H and the last r picked out so the name can be read as "HR". */
export function Wordmark({ className = "text-xl" }: { className?: string }) {
  return (
    <span className={`font-semibold tracking-tight text-ink ${className}`} aria-label="Haytcharr">
      <span aria-hidden="true">
        <span className="font-extrabold text-brand">H</span>aytcha<span className="font-extrabold text-brand">r</span>r
      </span>
    </span>
  );
}

export function Logo({ showName = true }: { showName?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark />
      {showName && <Wordmark />}
    </div>
  );
}
