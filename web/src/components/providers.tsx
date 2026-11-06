"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useAuth } from "@/stores/auth";
import { Toaster } from "@/components/ui/toaster";
import { ApiError } from "@/lib/api";

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            // Retrying a 4xx never helps; only retry flaky network/5xx once.
            retry: (count, err) =>
              count < 1 && !(err instanceof ApiError && err.status < 500),
          },
        },
      }),
  );
  // Never let one person's cached data outlive their session: drop everything
  // whenever the signed-in user changes or signs out (shared computers).
  useEffect(() => {
    let last = useAuth.getState().session?.userId ?? null;
    let lastUser = last; // last person seen signed in (survives a 401 sign-out)
    return useAuth.subscribe((state) => {
      const now = state.session?.userId ?? null;
      if (now === last) return;
      last = now;
      client.clear();
      // A half-filled form is kept across an expired session for the SAME person,
      // but must never be handed to someone else.
      if (now !== null) {
        if (lastUser !== null && now !== lastUser) {
          try { sessionStorage.removeItem("draft:add-staff"); } catch {}
        }
        lastUser = now;
      }
    });
  }, [client]);
  return (
    <QueryClientProvider client={client}>
      {children}
      <Toaster />
    </QueryClientProvider>
  );
}
