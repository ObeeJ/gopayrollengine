/**
 * HR from pure geometry, no badge: an H of two rectangle pillars and a
 * crossbar (navy), whose second pillar is also the stem of an R (blue) with a
 * ring as its bowl and a tilted rectangle as its leg. `bare` draws it all in
 * white, for use on a coloured tile.
 */
export function LogoMark({ className = "h-8 w-8", bare = false }: { className?: string; bare?: boolean }) {
  const navy = bare ? "#fff" : "#082f49";
  const blue = bare ? "#fff" : "#0284c7";
  return (
    <svg viewBox="3.5 4 24 24" className={className} aria-hidden="true">
      <rect x="5" y="7" width="4" height="18" rx="1.4" fill={navy} />
      <rect x="8" y="14.2" width="8" height="3.6" fill={navy} />
      <rect x="13" y="7" width="4" height="18" rx="1.4" fill={blue} />
      <rect x="19.2" y="15.6" width="3.8" height="10.2" rx="1.4" transform="rotate(-27 21 20.7)" fill={blue} />
      <circle cx="21.4" cy="11.4" r="3.9" fill="none" stroke={blue} strokeWidth="3.2" />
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
