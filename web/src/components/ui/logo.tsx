/**
 * HR monogram: an H and an R that share their middle stem, so the two letters
 * read as one mark. White strokes on the brand badge.
 */
export function LogoMark({ className = "h-8 w-8", bare = false }: { className?: string; bare?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      {!bare && <rect width="32" height="32" rx="9" fill="#0284c7" />}
      <g fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8.5 8v16" />
        <path d="M8.5 16h7" />
        <path d="M15.5 8v16" />
        <path d="M15.5 8h4.6a4 4 0 0 1 0 8h-4.6" />
        <path d="M19.2 16l4.3 8" />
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
