import Link from "next/link";

/**
 * An H built from four tiles and a circle in brand blues, with small gaps between them, in
 * the spirit of a tiled logo: two pillars, each in two tiles, and a round centre.
 * `bare` draws it in white tints, for use on a coloured tile.
 */
export function LogoMark({ className = "h-6 w-6", bare = false }: { className?: string; bare?: boolean }) {
  return (
    <svg viewBox="4 6 20 20" className={className} aria-hidden="true">
      <rect x="4" y="6" width="6.2" height="9.2" rx="1.2" fill={bare ? "#fff" : "#082f49"} fillOpacity={bare ? 1 : 1} />
      <rect x="4" y="16.8" width="6.2" height="9.2" rx="1.2" fill={bare ? "#fff" : "#0369a1"} fillOpacity={bare ? 0.7 : 1} />
      <rect x="17.8" y="6" width="6.2" height="9.2" rx="1.2" fill={bare ? "#fff" : "#0284c7"} fillOpacity={bare ? 0.85 : 1} />
      <rect x="17.8" y="16.8" width="6.2" height="9.2" rx="1.2" fill={bare ? "#fff" : "#38bdf8"} fillOpacity={bare ? 0.55 : 1} />
      <circle cx="14" cy="16" r="2.7" fill={bare ? "#fff" : "#7dd3fc"} fillOpacity={bare ? 0.4 : 1} />
    </svg>
  );
}

/** Lowercase wordmark: "haytch" + "arr", because the name is how "H R" sounds. The last r carries the accent colour. */
export function Wordmark({ className = "text-xl" }: { className?: string }) {
  return (
    <span className={`tracking-tight ${className}`} aria-label="haytcharr">
      <span aria-hidden="true">
        <span className="font-semibold text-dark">haytch</span>
        <span className="font-extrabold text-brand">ar</span>
        <span className="font-extrabold text-accent">r</span>
      </span>
    </span>
  );
}

/** The mark is sized from the text, so it stands exactly as tall as the "h" at every font size. */
export function Logo({ showName = true }: { showName?: boolean }) {
  return (
    <span className="inline-flex items-baseline gap-[0.35em] text-xl">
      <LogoMark className="h-[0.75em] w-[0.75em] shrink-0" />
      {showName && <Wordmark />}
    </span>
  );
}

/** The logo as a link to the home page. Use this on every screen; plain `Logo` is for artwork only. */
export function HomeLogo() {
  return (
    <Link href="/" aria-label="haytcharr home" className="inline-flex min-h-11 items-center">
      <Logo />
    </Link>
  );
}
