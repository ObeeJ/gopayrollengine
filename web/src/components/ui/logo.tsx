/**
 * An H built from five tiles in brand blues, with small gaps between them, in
 * the spirit of a tiled logo: two pillars, each in two tiles, and a crossbar.
 * `bare` draws it in white tints, for use on a coloured tile.
 */
export function LogoMark({ className = "h-8 w-8", bare = false }: { className?: string; bare?: boolean }) {
  return (
    <svg viewBox="2 3 28 26" className={className} aria-hidden="true">
      <rect x="3" y="4" width="7.6" height="11.2" rx="1.3" fill={bare ? "#fff" : "#082f49"} fillOpacity={bare ? 1 : 1} />
      <rect x="3" y="16.8" width="7.6" height="11.2" rx="1.3" fill={bare ? "#fff" : "#0369a1"} fillOpacity={bare ? 0.7 : 1} />
      <rect x="21.4" y="4" width="7.6" height="11.2" rx="1.3" fill={bare ? "#fff" : "#0284c7"} fillOpacity={bare ? 0.85 : 1} />
      <rect x="21.4" y="16.8" width="7.6" height="11.2" rx="1.3" fill={bare ? "#fff" : "#38bdf8"} fillOpacity={bare ? 0.55 : 1} />
      <rect x="11.8" y="12.2" width="8.4" height="7.6" rx="1.3" fill={bare ? "#fff" : "#7dd3fc"} fillOpacity={bare ? 0.4 : 1} />
    </svg>
  );
}

/** Lowercase wordmark: "haytch" + "arr", because the name is how "H R" sounds. */
export function Wordmark({ className = "text-xl" }: { className?: string }) {
  return (
    <span className={`tracking-tight ${className}`} aria-label="haytcharr">
      <span aria-hidden="true">
        <span className="font-semibold text-dark">haytch</span>
        <span className="font-extrabold text-brand">arr</span>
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
