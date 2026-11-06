/**
 * Three slanted, round-ended bars that grow as they climb: pay stepping up, on
 * time. Same family as the old stacked-bar mark, but softer and unique to us.
 */
export function LogoMark({ className = "h-8 w-8", bare = false }: { className?: string; bare?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      {!bare && <rect width="32" height="32" rx="9" fill="#0284c7" />}
      <g transform="translate(3.4 0) skewX(-18)" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" fill="none">
        <path d="M11 22.5h6" opacity=".55" />
        <path d="M11 16h10" opacity=".8" />
        <path d="M11 9.5h14" />
      </g>
    </svg>
  );
}

/** "Haytch" + "Arr": the name is how "H R" sounds, so the Arr is picked out. */
export function Wordmark({ className = "text-xl" }: { className?: string }) {
  return (
    <span className={`tracking-tight ${className}`} aria-label="Haytcharr">
      <span aria-hidden="true">
        <span className="font-semibold text-dark">Haytch</span>
        <span className="font-extrabold text-brand">Arr</span>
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
