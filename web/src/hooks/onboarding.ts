import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { normalizeNgPhone } from "@/lib/format";
import type { OnboardingValues } from "@/lib/schemas/onboarding";
import { useSession } from "@/stores/auth";

export type Onboarding = {
  status: "unverified" | "pending" | "verified" | "rejected";
  business_name: string;
  /** The signed-in person's own email, and whether they have proved it is theirs. */
  email?: string;
  email_confirmed?: boolean;
  review_note?: string;
  /** What was sent, so an admin can correct it. Only after it was sent back. */
  details?: {
    legal_name: string;
    registration_type: string;
    registration_number: string;
    address: string;
    owner_name: string;
    owner_phone: string;
  };
};

/** Has Haytcharr confirmed this business yet? */
export function useOnboarding() {
  const { ready, session } = useSession();
  return useQuery({
    queryKey: ["onboarding"],
    enabled: ready && !!session && session.role !== "worker",
    queryFn: () => api<Onboarding>("/onboarding/"),
    // Many parts of a page ask this. After a failure, a part that appears must not
    // ask again, or the page would ask, hide, show and ask for ever.
    retryOnMount: false,
    // While we are checking, look again every minute so the page opens by itself.
    refetchInterval: (q) => (q.state.data?.status === "pending" ? 60_000 : false),
  });
}

/**
 * True when features should show as locked. This is only for display: the
 * server refuses locked actions itself. So if the status cannot be loaded we do
 * not lock the screen of a business that may well be verified.
 */
export function useLocked() {
  const { data } = useOnboarding();
  return !!data && data.status !== "verified";
}

/** True once we know locked features may be asked for (see useLocked for errors). */
export function useUnlocked() {
  const { data, isFetched } = useOnboarding();
  return data ? data.status === "verified" : isFetched;
}

/** Types the emailed code back in. */
export function useConfirmEmail() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => api<{ email_confirmed: boolean }>("/onboarding/confirm-email", { body: { code } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["onboarding"] }),
  });
}

export function useSendEmailCode() {
  return useMutation({ mutationFn: () => api<{ message: string }>("/onboarding/email-code", { body: {} }) });
}

export function useSubmitOnboarding() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: OnboardingValues) =>
      api<{ status: string }>("/onboarding/", {
        body: {
          legal_name: v.legalName,
          registration_type: v.registrationType,
          registration_number: v.registrationType === "not_registered" ? "" : v.registrationNumber,
          address: v.address,
          owner_name: v.ownerName,
          owner_phone: normalizeNgPhone(v.ownerPhone),
        },
      }),
    onSettled: () => qc.invalidateQueries({ queryKey: ["onboarding"] }),
  });
}
