const FALLBACK = "/overview";

// After sign-in we send the person back to where they were, but only to a
// page on this same site. String-prefix checks are not enough: browsers treat
// "\" like "/", so "/\evil.com" would leave the site. Instead we resolve the
// value like a browser would and require the origin to be unchanged.
export function safeNext(from: string | null, origin = window.location.origin): string {
  if (!from || !from.startsWith("/")) return FALLBACK;
  // Backslashes, control characters and whitespace have no place in a path
  // we generated ourselves; refuse rather than guess how a browser will read them.
  if (/[\\\u0000-\u001f\u007f\s]/.test(from)) return FALLBACK;
  try {
    const u = new URL(from, origin);
    if (u.origin !== origin) return FALLBACK;
    const out = u.pathname + u.search + u.hash;
    // Resolving tidies dot-segments, so "/.//evil.com" comes out as
    // "//evil.com" — a link to another site. Check what we RETURN, not just
    // what we parsed, and confirm it still resolves to our own origin.
    if (!out.startsWith("/") || out.startsWith("//")) return FALLBACK;
    if (new URL(out, origin).origin !== origin) return FALLBACK;
    return out;
  } catch {
    return FALLBACK;
  }
}
