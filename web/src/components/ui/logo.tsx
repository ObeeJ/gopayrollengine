/**
 * Three payroll "plates" stacked on each other, each peeking out beneath the one
 * above, with a tick on the top plate: every salary landing, layer by layer.
 */
export function LogoMark({ className = "h-8 w-8", bare = false }: { className?: string; bare?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      {!bare && <rect width="32" height="32" rx="9" fill="#0284c7" />}
      <g stroke="#0284c7" strokeWidth="1.6" strokeLinejoin="round">
        <path d="M16 14.5 27 20l-11 5.5L5 20z" fill="#fff" fillOpacity=".45" />
        <path d="M16 10 27 15.5 16 21 5 15.5z" fill="#fff" fillOpacity=".75" />
        <path d="M16 5.5 27 11 16 16.5 5 11z" fill="#fff" />
      </g>
      <path d="m12.9 10.9 2.3 2.1 3.9-4.1" fill="none" stroke="#0284c7" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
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
