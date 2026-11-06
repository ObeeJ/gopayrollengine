/**
 * HR from pure geometry: an H of two rectangle pillars and a crossbar, whose
 * second pillar is also the stem of an R, with a ring as its bowl and a
 * tilted rectangle as its leg. Rectangles and one circle, nothing freehand.
 */
export function LogoMark({ className = "h-8 w-8", bare = false }: { className?: string; bare?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      {!bare && <rect width="32" height="32" rx="9" fill="#0284c7" />}
      <g fill="#fff">
        <rect x="5" y="7" width="4" height="18" rx="1.4" />
        <rect x="8" y="14.2" width="8" height="3.6" />
        <rect x="13" y="7" width="4" height="18" rx="1.4" />
        <rect x="19.2" y="15.6" width="3.8" height="10.2" rx="1.4" transform="rotate(-27 21 20.7)" />
      </g>
      <circle cx="21.4" cy="11.4" r="3.9" fill="none" stroke="#fff" strokeWidth="3.2" />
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
