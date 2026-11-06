import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Session = {
  token: string;
  orgId: string;
  userId: string;
  role: string;
  mustChangePassword: boolean;
};

type AuthState = {
  session: Session | null;
  signIn: (s: Session) => void;
  setToken: (token: string, mustChangePassword: boolean) => void;
  signOut: () => void;
};

// The Go API issues a bearer token that the browser sends on every call, so
// the token lives in localStorage (persisted by zustand). Trade-off: any
// script running on this origin could read it, so keep third-party scripts
// off these pages and keep the API's token lifetime short (8h today).
export const useAuth = create<AuthState>()(
  persist(
    (set) => ({
      session: null,
      signIn: (session) => set({ session }),
      setToken: (token, mustChangePassword) =>
        set((s) =>
          s.session ? { session: { ...s.session, token, mustChangePassword } } : s,
        ),
      signOut: () => set({ session: null }),
    }),
    { name: "prometheus-auth" },
  ),
);

/**
 * The signed-in session, plus `ready`: false until the page has finished
 * hydrating. While React hydrates, zustand reports its *initial* (signed-out)
 * state, so acting on `session` before `ready` would bounce a signed-in person
 * to the sign-in page on every reload or deep link.
 */
export function useSession() {
  // false while hydrating (server snapshot), true once the client has taken over.
  const ready = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const session = useAuth((s) => s.session);
  return { ready, session };
}
