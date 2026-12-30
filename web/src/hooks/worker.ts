import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Advance, Bill, BillTimingPlan, EarnedWages, MyTimeEntry, Page, Payslip, Savings } from "@/lib/types";

// Worker (employee) endpoints. The signed-in token is employee-scoped, so none
// of these take an employee id: the server decides who you are.
export const useWages = () => useQuery({ queryKey: ["w-wages"], queryFn: () => api<EarnedWages>("/worker/wages") });
export const useAdvances = () => useQuery({ queryKey: ["w-advances"], queryFn: () => api<{ data: Advance[] }>("/worker/advances") });
export const usePayslips = () => useQuery({ queryKey: ["w-payslips"], queryFn: () => api<Page<Payslip>>("/worker/payslips") });
export const useMyTimeEntries = () => useQuery({ queryKey: ["w-time"], queryFn: () => api<{ data: MyTimeEntry[] }>("/worker/time-entries") });
export const useSavings = () => useQuery({ queryKey: ["w-savings"], queryFn: () => api<Savings>("/worker/savings") });
export const useBills = () => useQuery({ queryKey: ["w-bills"], queryFn: () => api<{ data: Bill[] }>("/worker/bills") });
export const useBillTiming = () => useQuery({ queryKey: ["w-bill-timing"], queryFn: () => api<BillTimingPlan>("/worker/bill-timing") });

function useAct<V, D>(fn: (v: V) => Promise<D>, keys: string[][]) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => keys.forEach((k) => void qc.invalidateQueries({ queryKey: k })) });
}

export const useRequestAdvance = () =>
  useAct((v: { amount: number; reason: string }) => api<Advance>("/worker/advances", { body: v, idempotent: true, handle401: false }), [["w-wages"], ["w-advances"], ["w-bill-timing"]]);
export const useSubmitTime = () =>
  useAct((v: { work_date: string; minutes_worked: number; shift_type: string; note: string }) => api<MyTimeEntry>("/worker/time-entries", { body: v }), [["w-time"]]);
export const useSaveSavings = () =>
  useAct((v: { enabled: boolean; mode: string; amount: number }) => api<unknown>("/worker/savings", { body: v }), [["w-savings"]]);
export const useAddBill = () => useAct((v: { name: string; amount: number; due_day: number }) => api<Bill>("/worker/bills", { body: v }), [["w-bills"], ["w-bill-timing"]]);
export const useRemoveBill = () => useAct((id: string) => api<unknown>(`/worker/bills/${id}`, { method: "DELETE" }), [["w-bills"], ["w-bill-timing"]]);
export const useProtectPayday = () => useAct((v: { amount: number }) => api<unknown>("/worker/protected-payday", { body: v }), [["w-wages"]]);

export function useRequestOtp() {
  return useMutation({ mutationFn: (phone: string) => api<{ message: string }>("/worker/auth/otp", { body: { phone }, public: true }) });
}
export function useWorkerLogin() {
  return useMutation({
    mutationFn: (v: { phone: string; otp: string }) =>
      api<{ token: string; org_id?: string; employee_id?: string }>("/worker/auth/login", { body: v, public: true }),
  });
}

export type D2CSignupInput = {
  name: string;
  phone: string;
  email: string;
  account_number: string;
  bank_code: string;
  bvn: string;
  accepted_disclosure: boolean;
};

export function useD2CSignup() {
  return useMutation({
    mutationFn: (v: D2CSignupInput) =>
      api<{ token: string; org_id: string; employee_id: string; role: string }>("/d2c/signup", {
        body: v,
        public: true,
      }),
  });
}

export const useD2CInitiateLink = () =>
  useMutation({
    mutationFn: () => api<{ session_token: string; redirect_url: string }>("/worker/d2c/bank-link/initiate", { method: "POST", body: {} }),
  });

export const useD2CCompleteLink = () =>
  useAct(
    (v: { callback_token: string; consent: boolean }) =>
      api<{ id: string; provider: string; status: string }>("/worker/d2c/bank-link/complete", { body: v }),
    [["w-wages"]],
  );

export const useD2CAuthorizeDebit = () =>
  useAct(
    (v: { consent: boolean }) =>
      api<{ debit_mandate_ref: string; debit_authorized_at: string }>("/worker/d2c/bank-link/authorize-debit", { body: v }),
    [["w-wages"]],
  );

export const useD2CRevokeDebitMandate = () =>
  useAct(
    () => api<{ debit_mandate_revoked_at: string }>("/worker/d2c/bank-link/revoke-debit-mandate", { method: "POST", body: {} }),
    [["w-wages"]],
  );

export const useD2CRevokeLink = () =>
  useAct(
    () => api<{ revoked_at: string }>("/worker/d2c/bank-link/revoke", { method: "POST", body: {} }),
    [["w-wages"]],
  );
