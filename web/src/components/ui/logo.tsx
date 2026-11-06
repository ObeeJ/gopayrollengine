/**
 * HR monogram, one line weight throughout: an H (navy) whose second pillar is
 * also the stem of an R (blue), with a half-round bowl and a straight leg.
 * `bare` draws it all in white, for use on a coloured tile.
 */
export function LogoMark({ className = "h-8 w-8", bare = false }: { className?: string; bare?: boolean }) {
  const navy = bare ? "#fff" : "#082f49";
  const blue = bare ? "#fff" : "#0284c7";
  return (
    <svg viewBox="3 4 24 24" className={className} aria-hidden="true">
      <rect x="4" y="6" width="4" height="20" fill={navy} />
      <rect x="8" y="14" width="7" height="4" fill={navy} />
      <rect x="13" y="6" width="4" height="20" fill={blue} />
      <path d="M17 8h3.2a4.5 4.5 0 0 1 0 9H17" fill="none" stroke={blue} strokeWidth="4" />
      <path d="M19.6 17 26.2 26" fill="none" stroke={blue} strokeWidth="4" />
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
