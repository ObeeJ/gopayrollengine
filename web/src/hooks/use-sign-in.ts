import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { LoginResponse, SignInValues } from "@/lib/schemas/auth";
import { useAuth } from "@/stores/auth";

export function useSignIn() {
  const signIn = useAuth((s) => s.signIn);
  return useMutation({
    mutationFn: (v: SignInValues) =>
      api<LoginResponse>("/auth/login", { body: v, public: true }),
    onSuccess: (r) =>
      signIn({
        token: r.token,
        orgId: r.org_id,
        userId: r.user_id,
        role: r.role,
        mustChangePassword: r.must_change_password,
      }),
  });
}
