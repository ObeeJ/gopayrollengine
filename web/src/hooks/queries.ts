import { useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useUnlocked } from "@/hooks/onboarding";
import { api } from "@/lib/api";
import type {
  BillingQuote,
  BillingRateCard,
  BillingStatement,
  CSVImportResult,
  ComplianceReport,
  ConsentRecord,
  Employee,
  EmployerUser,
  EwaPolicy,
  FundingStatus,
  HardshipGrant,
  LegalPosture,
  Page,
  PayrollListEntry,
  PayrollPolicy,
  PayrollView,
  Predictive,
  StatutorySchedule,
  TimeEntry,
  WorkforceDependency,
} from "@/lib/types";

// NOTE: the Go router registers collection routes with a trailing slash and
// redirects without one. A browser will not follow that redirect across origins
// (no CORS headers on it), so every collection path below ends in "/".

/* ───────────────────────────── reads ───────────────────────────── */

export const useEmployees = (page = 1, pageSize = 100) =>
  useQuery({
    queryKey: ["employees", page, pageSize],
    queryFn: () => api<Page<Employee>>(`/employees/?page=${page}&page_size=${pageSize}`),
  });

/** Every employee, fetched page by page (100 at a time), for totals that must cover everyone. */
export const useAllEmployees = (enabled = true) =>
  useQuery({
    queryKey: ["employees", "all"],
    enabled,
    queryFn: async () => {
      const all: Employee[] = [];
      for (let page = 1; page <= 200; page++) {
        const r = await api<Page<Employee>>(`/employees/?page=${page}&page_size=100`);
        all.push(...r.data);
        if (r.data.length === 0 || all.length >= r.total) return { data: all, total: r.total };
      }
      throw new Error("too many staff to preview");
    },
  });

export const usePayrolls = (pageSize = 1, page = 1) =>
  useQuery({
    queryKey: ["payrolls", pageSize, page],
    queryFn: () => api<Page<PayrollListEntry>>(`/payrolls/?page=${page}&page_size=${pageSize}`),
  });

export const usePayroll = (id: string | null) =>
  useQuery({
    queryKey: ["payroll", id],
    enabled: !!id,
    queryFn: () => api<PayrollView>(`/payrolls/${id}`),
  });

export const useFunding = () =>
  useQuery({ queryKey: ["funding"], queryFn: () => api<FundingStatus>("/funding-account/") });

export const useWorkforce = () =>
  useQuery({
    enabled: useUnlocked(),
    queryKey: ["workforce"],
    queryFn: () => api<WorkforceDependency>("/analytics/workforce-dependency"),
  });

export const usePredictive = () =>
  useQuery({ enabled: useUnlocked(), queryKey: ["predictive"], queryFn: () => api<Predictive>("/analytics/predictive") });

export const usePendingTimeEntries = () =>
  useQuery({
    queryKey: ["time-entries", "pending"],
    queryFn: () => api<{ data: TimeEntry[]; total: number }>("/time-entries/"),
  });

export const useUsers = () =>
  useQuery({ queryKey: ["users"], queryFn: () => api<{ users: EmployerUser[] }>("/users/") });

export const usePolicy = () => useQuery({ queryKey: ["policy"], queryFn: () => api<EwaPolicy>("/policy/") });

export const usePayrollPolicy = () =>
  useQuery({ queryKey: ["payroll-policy"], queryFn: () => api<PayrollPolicy>("/payroll-policy/") });

export const useConsents = (employeeId: string | undefined) =>
  useQuery({
    queryKey: ["consent", employeeId],
    enabled: !!employeeId,
    queryFn: () => api<ConsentRecord[] | { data: ConsentRecord[] }>(`/consent/${employeeId}`).then((r) => (Array.isArray(r) ? r : r.data ?? [])),
  });

export const useCompliance = (enabled: boolean) =>
  useQuery({
    queryKey: ["compliance"],
    enabled,
    retry: false,
    queryFn: () => api<ComplianceReport>("/compliance/report"),
  });

export const useBillingStatement = (month?: string) =>
  useQuery({
    queryKey: ["billing", "statement", month ?? "current"],
    queryFn: () => api<BillingStatement>(`/billing/statement${month ? `?month=${month}` : ""}`),
  });

export const useBillingQuote = (amountKobo: number, enabled: boolean) =>
  useQuery({
    queryKey: ["billing", "quote", amountKobo],
    enabled: enabled && amountKobo > 0,
    queryFn: () => api<BillingQuote>(`/billing/quote?amount_kobo=${amountKobo}`),
  });

export const useBillingPricing = () =>
  useQuery({
    queryKey: ["billing", "pricing"],
    queryFn: () => api<BillingRateCard>("/billing/pricing"),
  });

export const useHardshipGrants = (employeeId: string | undefined) =>
  useQuery({
    queryKey: ["hardship-grants", employeeId],
    enabled: !!employeeId,
    queryFn: () => api<{ data: HardshipGrant[]; total: number }>(`/employees/${employeeId}/hardship-grants`),
  });

export const useStatutorySchedule = (includeNhf = false) =>
  useQuery({
    enabled: useUnlocked(),
    queryKey: ["statutory-schedule", includeNhf],
    queryFn: () => api<StatutorySchedule>(`/payrolls/statutory-schedule?include_nhf=${includeNhf ? "true" : "false"}`),
  });

export const useLegalPosture = () =>
  useQuery({
    enabled: useUnlocked(),
    queryKey: ["legal-posture"],
    queryFn: () => api<LegalPosture>("/legal-posture"),
  });

/* ─────────────────────────── mutations ─────────────────────────── */

function useInvalidating<TVars, TData>(fn: (v: TVars) => Promise<TData>, keys: string[][]) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      for (const k of keys) void qc.invalidateQueries({ queryKey: k });
    },
  });
}

/**
 * One idempotency key per action, kept until that action succeeds. If a request
 * times out and the person clicks again, the SAME key is re-sent, so the server
 * runs the action once instead of twice.
 */
function useStickyKeys() {
  const keys = useRef(new Map<string, string>());
  return async <T,>(action: string, run: (key: string) => Promise<T>): Promise<T> => {
    let key = keys.current.get(action);
    if (!key) {
      key = crypto.randomUUID();
      keys.current.set(action, key);
    }
    const result = await run(key);
    keys.current.delete(action);
    return result;
  };
}

export type NewEmployee = {
  name: string;
  email: string;
  phone: string;
  account_number: string;
  bank_code: string;
  bvn: string;
  wage_type: "salaried" | "hourly";
  salary?: number;
  hourly_rate_kobo?: number;
};

export const useCreateEmployee = () =>
  useInvalidating((v: NewEmployee) => api<Employee>("/employees/", { body: v, idempotent: true }), [["employees"], ["workforce"], ["statutory-schedule"]]);

export const useImportEmployees = () => {
  const once = useStickyKeys();
  return useInvalidating(
    (csv: string) => once(`csv:${csv.length}:${csv.slice(0, 48)}`, (key) => api<CSVImportResult>("/employees/import", { body: { csv }, idempotent: key })),
    [["employees"], ["workforce"], ["statutory-schedule"]],
  );
};

export const useUpdateEmployee = (id: string) =>
  useInvalidating((v: Partial<NewEmployee>) => api<Employee>(`/employees/${id}`, { method: "PATCH", body: v }), [["employees"], ["statutory-schedule"]]);

export const useTerminateEmployee = (id: string) =>
  useInvalidating((v: { reason: string }) => api<Employee>(`/employees/${id}/terminate`, { body: v }), [["employees"], ["workforce"], ["statutory-schedule"]]);

// Money-moving calls take an explicit idempotency key that the CALLER keeps until the
// action succeeds, so a timeout followed by a second click retries the same action
// instead of paying twice.
export const useIssueGrant = (id: string) =>
  useInvalidating(
    (v: { amount: number; reason: string; key: string }) =>
      api<unknown>(`/employees/${id}/hardship-grants`, { body: { amount: v.amount, reason: v.reason }, idempotent: v.key }),
    [["funding"], ["hardship-grants", id]],
  );

export const useRecordConsent = (employeeId: string) =>
  useInvalidating(
    (v: { consent_type: string; granted: boolean }) => api<unknown>("/consent/", { body: { employee_id: employeeId, ...v } }),
    [["consent", employeeId], ["legal-posture"]],
  );

export const useCreatePayroll = () =>
  useInvalidating(
    (v: { period: string; key: string }) => api<PayrollListEntry>("/payrolls/", { body: { period: v.period }, idempotent: v.key }),
    [["payrolls"], ["billing"]],
  );

export const useRetryPayroll = () => {
  const once = useStickyKeys();
  return useInvalidating(
    (id: string) => once(`retry:${id}`, (key) => api<unknown>(`/payrolls/${id}/retry`, { method: "POST", body: {}, idempotent: key })),
    [["payrolls"], ["payroll"]],
  );
};

export const useResolveItem = (payrollId: string) => {
  const once = useStickyKeys();
  return useInvalidating(
    (v: { itemId: string; outcome: "paid" | "failed"; note: string; evidence?: string }) =>
      once(`resolve:${v.itemId}:${v.outcome}`, (key) =>
        api<unknown>(`/payrolls/${payrollId}/items/${v.itemId}/resolve`, {
          body: { outcome: v.outcome, note: v.note, evidence: v.evidence ?? "" },
          idempotent: key,
        }),
      ),
    [["payrolls"], ["payroll"]],
  );
};

export const useReviewTimeEntry = () =>
  useInvalidating(
    (v: { id: string; action: "approve" | "reject"; reason?: string }) =>
      api<TimeEntry>(`/time-entries/${v.id}/${v.action}`, { body: v.action === "reject" ? { reason: v.reason } : {} }),
    [["time-entries"]],
  );

export const useCreateUser = () =>
  useInvalidating(
    (v: { email: string; name?: string; role: string }) =>
      api<{ user: EmployerUser; temporary_password: string }>("/users/", { body: v }),
    [["users"]],
  );

export const useUpdateUser = () =>
  useInvalidating(
    (v: { id: string; role?: string; is_active?: boolean }) =>
      api<EmployerUser>(`/users/${v.id}`, { method: "PATCH", body: { role: v.role, is_active: v.is_active } }),
    [["users"]],
  );

export const useResetPassword = () =>
  useMutation({
    mutationFn: (id: string) => api<{ temporary_password: string }>(`/users/${id}/reset-password`, { method: "POST", body: {} }),
  });

export const useSavePolicy = () =>
  useInvalidating((v: Partial<EwaPolicy> & { counselling_contact?: string }) => api<EwaPolicy>("/policy/", { method: "PUT", body: v }), [["policy"], ["legal-posture"], ["billing"]]);

export const useSavePayrollPolicy = () =>
  useInvalidating((v: PayrollPolicy) => api<PayrollPolicy>("/payroll-policy/", { method: "PUT", body: v }), [["payroll-policy"]]);

export const useProvisionFunding = () =>
  useInvalidating((v: { contact_email: string }) => api<unknown>("/funding-account/", { body: v }), [["funding"], ["legal-posture"], ["billing"]]);
