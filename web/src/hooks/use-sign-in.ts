import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { LoginResponse, SignInValues } from "@/lib/schemas/auth";
import type { SignUpValues } from "@/lib/schemas/onboarding";
import { useAuth } from "@/stores/auth";

const toSession = (r: LoginResponse) => ({
  token: r.token,
  orgId: r.org_id,
  userId: r.user_id,
  role: r.role,
  mustChangePassword: r.must_change_password,
});

/** Opens a business account. The person is signed in straight away. */
export function useSignUp() {
  const signIn = useAuth((s) => s.signIn);
  return useMutation({
    mutationFn: (v: SignUpValues) =>
      api<LoginResponse>("/auth/signup", {
        body: { business_name: v.businessName, email: v.email, password: v.password },
        public: true,
      }),
    onSuccess: (r) => signIn(toSession(r)),
  });
}

export function useSignIn() {
  const signIn = useAuth((s) => s.signIn);
  return useMutation({
    mutationFn: (v: SignInValues) =>
      api<LoginResponse>("/auth/login", { body: v, public: true }),
    onSuccess: (r) => signIn(toSession(r)),
  });
}
