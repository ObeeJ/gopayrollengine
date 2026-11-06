import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { ChangePasswordResponse, SetPasswordValues } from "@/lib/schemas/auth";
import { useAuth } from "@/stores/auth";

export function useChangePassword() {
  const setToken = useAuth((s) => s.setToken);
  const signOut = useAuth((s) => s.signOut);
  return useMutation({
    mutationFn: (v: SetPasswordValues) =>
      api<ChangePasswordResponse>("/auth/password", {
        body: { current_password: v.current, new_password: v.next },
        handle401: true, // a 401 here means "wrong temporary password", not "session over"
      }),
    onSuccess: (r) => {
      // The API hands back a fresh token with the "must change" flag cleared.
      // If it could not, the person has to sign in again with the new password.
      if (r.token) setToken(r.token, false);
      else signOut();
    },
  });
}
