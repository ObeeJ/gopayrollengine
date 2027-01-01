// Shapes returned by the Go API (see internal/models and internal/services).
// Money is always whole kobo.
export type Page<T> = { data: T[]; page: number; page_size: number; total: number };

export type Employee = {
  id: string;
  name: string;
  email: string; // masked by the API
  account_number: string; // masked: ****1234
  bank_code: string;
  salary: number; // kobo
  wage_type: "salaried" | "hourly";
  hourly_rate_kobo: number;
  is_active: boolean;
  created_at: string;
};

export type PayrollSummary = {
  outcome: "pending" | "in_progress" | "paid" | "partially_paid" | "failed";
  paid_items: number;
  failed_items: number;
  processing_items: number;
  pending_items: number;
  paid_kobo: number;
  failed_kobo: number;
  stuck: boolean;
};

export type PayrollListEntry = {
  id: string;
  period: string;
  status: string;
  total_amount: number;
  pending_count: number;
  created_at: string;
  updated_at: string;
  summary: PayrollSummary;
};

export type PayrollItem = {
  id: string;
  payroll_id: string;
  employee_id: string;
  employee_name: string;
  amount: number;
  status: "pending" | "processing" | "completed" | "failed";
  error_message: string;
  attempt: number;
  gross_kobo?: number;
  advances_deducted_kobo?: number;
  savings_kobo?: number;
  sent_at?: string;
  settled_at?: string;
};

export type PayrollView = PayrollListEntry & { items: PayrollItem[] };

export type FundingStatus = {
  account?: { account_number: string; account_name: string; bank_name: string; updated_at: string };
  exposure: { minor: number; currency: string };
};

export type WorkforceDependency = {
  active_employees: number;
  suppressed: boolean;
  suppressed_reason?: string;
  breakdown?: { tier: string; count?: number; percent?: number; suppressed: boolean }[];
};

export type Predictive = { predicted_amount: number; risk_level: string; message: string };

export type TimeEntry = {
  id: string;
  employee_id: string;
  work_date: string;
  minutes_worked: number;
  shift_type: string;
  status: "pending" | "approved" | "rejected";
  note?: string;
};

export type EmployerUser = {
  id: string;
  email: string;
  name: string;
  role: "admin" | "viewer" | "compliance";
  is_active: boolean;
  must_change_password: boolean;
  last_login_at?: string;
};

export type EwaPolicy = {
  enabled: boolean;
  max_accrual_pct: number;
  absolute_cap_kobo: number;
  min_draw_kobo: number;
  max_draws_per_period: number;
  cooling_off_hours: number;
  emergency_floor_kobo: number;
  require_funding_coverage: boolean;
  counselling_resource_name: string;
};

export type PayrollPolicy = {
  overtime_threshold_minutes_per_week: number;
  overtime_multiplier_bps: number;
  night_shift_multiplier_bps: number;
  weekend_shift_multiplier_bps: number;
  holiday_shift_multiplier_bps: number;
};

export type ConsentRecord = {
  id: string;
  employee_id: string;
  consent_type: string;
  granted: boolean;
  consented_at: string;
};

export type ComplianceReport = {
  generated_at: string;
  period: string;
  migration_version: { version: number; dirty: boolean };
  audit_summary: { total_events: number; by_action: Record<string, number> };
  payroll_summary: { total_batches: number; total_disbursed: number; success_rate_pct: number };
  consent_summary: { total_records: number; active_consents: number; withdrawals: number };
  bvn_summary: { total_verified: number; total_failed: number; success_rate_pct: number };
  security_checks: Record<string, boolean>;
};

export type PricingTier = { from_kobo: number; up_to_kobo: number; rate_bps: number };
export type FeeLine = { from_kobo: number; up_to_kobo: number; rate_bps: number; amount_kobo: number; fee_kobo: number };
export type BillingRateCard = {
  payroll_tiers: PricingTier[];
  advance_facilitation_bps: number;
  early_funding_rebate_bps: number;
  partner_commission_bps: number;
  transfer_fees: string;
  worker_fees: string;
  billing_period: string;
};
export type BillingStatement = {
  month: string;
  payroll: { volume_kobo: number; lines: FeeLine[]; fee_kobo: number; effective_bps: number; payouts: number };
  advances: { volume_kobo: number; rate_bps: number; fee_kobo: number };
  gross_fee_kobo?: number;
  early_funding_active?: boolean;
  early_funding_rebate_bps?: number;
  early_funding_rebate_kobo?: number;
  total_fee_kobo: number;
  partner_commission_bps?: number;
  partner_commission_preview_kobo?: number;
  transfer_fees_absorbed_kobo: number;
  next_tier?: { starts_at_kobo: number; remaining_kobo: number; rate_bps: number };
  tiers: PricingTier[];
  notes: string[];
};
export type BillingQuote = { amount_kobo: number; fee_kobo: number; month_to_date_kobo: number; total_debit_kobo: number };

export type HardshipGrant = {
  id: string;
  employee_id: string;
  amount_kobo: number;
  reason: string;
  status: string;
  created_at: string;
  disbursed_at?: string;
};

export type CSVRowError = { row: number; name?: string; field: string; message: string };
export type CSVImportResult = { imported: number; data: Employee[] };

export type StatutoryLine = {
  employee_id: string;
  employee_name: string;
  wage_type: "salaried" | "hourly";
  monthly_gross_kobo: number;
  employee_pension_kobo: number;
  employer_pension_kobo: number;
  nhf_kobo: number;
  monthly_rent_relief_kobo: number;
  annual_chargeable_kobo: number;
  monthly_paye_kobo: number;
  net_after_statutory_kobo: number;
  tax_exempt_under_800k: boolean;
  labour_act_safe_ewa_cap_kobo: number;
};

export type StatutorySchedule = {
  law_basis: string;
  include_nhf: boolean;
  active_employees: number;
  tax_exempt_employees: number;
  total_monthly_gross_kobo: number;
  total_employee_pension_kobo: number;
  total_employer_pension_kobo: number;
  total_nhf_kobo: number;
  total_monthly_paye_kobo: number;
  total_employer_remittance_kobo: number;
  lines: StatutoryLine[];
};

export type LegalCheck = {
  code: string;
  regulation: string;
  title: string;
  passed: boolean;
  action_hint?: string;
};

export type LegalPosture = {
  all_clear: boolean;
  passed_count: number;
  total_checks: number;
  rebate_active: boolean;
  checks: LegalCheck[];
};

/* ───────── worker (employee-facing) ───────── */
export type EarnedWages = {
  period: string;
  monthly_salary: number;
  earned_to_date: number;
  max_advance: number;
  policy_cap: number;
  tier_cap: number;
  outstanding: number;
  minimum_draw: number;
  draws_this_month: number;
  max_draws: number;
};
export type Advance = { id: string; period: string; amount_kobo: number; status: string; recovered_kobo: number; decline_reason?: string; created_at: string };
export type Payslip = { id: string; period: string; state: string; net: number; breakdown_available: boolean; gross?: number; advances_deducted?: number; savings?: number; paid_at?: string };
export type Savings = { preference: { enabled: boolean; mode: string; amount: number } | null; balance: unknown };
export type Bill = { id: string; name: string; amount_kobo: number; due_day: number };
export type BillTimingEntry = {
  bill: Bill;
  due_date: string;
  mismatched: boolean;
  coverable: boolean;
};
export type BillTimingPlan = {
  as_of: string;
  next_payday: string;
  available: number;
  bills: BillTimingEntry[];
  total_due_before_payday: number;
  total_coverable: number;
};
export type MyTimeEntry = TimeEntry & { rejection_reason?: string };
export type Wellbeing = { message?: string; counselling_resource?: string; contact?: string } & Record<string, unknown>;
