import { useAuth } from "@/stores/auth";

// The browser talks to the Go API directly (no Next.js proxy in between).
// The API must list this app's origin in CORS_ALLOWED_ORIGINS.
// A published build without an address must not guess one: "" means not open yet.
export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === "production" ? "" : "http://localhost:8080")
).replace(/\/$/, "");

/** Page navigation lives behind an object so tests can observe it (jsdom cannot navigate). */
export const nav = {
  // replace(), not assign(): Back must not return to a page that no longer works.
  replace: (url: string) => window.location.replace(url),
};

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    /** The server's full JSON error body, e.g. a declined advance's reason. */
    public body?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type Options = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  /** Login itself must not bounce to "session ended" on a 401. */
  public?: boolean;
  /**
   * The API also uses 401 for "wrong current password" on /auth/password.
   * Calls like that handle their own 401 instead of ending the session.
   */
  handle401?: boolean;
  /**
   * Money-moving and create calls need an Idempotency-Key so a double click or
   * network retry can never run twice. Pass your own to make a retry reuse it.
   */
  idempotent?: boolean | string;
  signal?: AbortSignal;
};

export async function api<T>(path: string, opts: Options = {}): Promise<T> {
  if (!API_URL) throw new ApiError(0, "Haytcharr accounts are not open yet. Please check back soon.");
  const token = opts.public ? null : useAuth.getState().session?.token;
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/v1${path}`, {
      method: opts.method ?? (opts.body ? "POST" : "GET"),
      headers: {
        ...(opts.body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(opts.idempotent
          ? { "Idempotency-Key": typeof opts.idempotent === "string" ? opts.idempotent : crypto.randomUUID() }
          : {}),
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      signal: opts.signal ?? AbortSignal.timeout(30_000),
    });
  } catch {
    throw new ApiError(0, "We couldn't reach the server. Check your connection and try again.");
  }

  if (res.status === 401 && token && !opts.handle401) {
    // Token expired or revoked: send the person to sign in and bring them back.
    useAuth.getState().signOut();
    if (typeof window !== "undefined") {
      const from = window.location.pathname + window.location.search;
      // If the person was in the middle of the Add staff form, tell the sign-in
      // screen their draft has been kept (see staff-form.tsx).
      let kept = "";
      try {
        if (sessionStorage.getItem("draft:add-staff")) kept = "&kept=Add%20staff";
      } catch {
        /* storage blocked: nothing was kept, so say nothing */
      }
      nav.replace(
        `/sign-in?reason=session-ended&from=${encodeURIComponent(from)}${kept}`,
      );
    }
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(
      res.status,
      typeof (data as { error?: unknown } | null)?.error === "string"
        ? (data as { error: string }).error
        : `Request failed (${res.status})`,
      data,
    );
  }
  return data as T;
}
