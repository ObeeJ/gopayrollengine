// A stand-in for the Go API, for UI tests that need no database.
// It copies the REAL server's quirks on purpose, so the UI cannot rely on behaviour the real one lacks:
//   * collection routes only exist WITH a trailing slash (without it: 301, no CORS headers)
//   * a wrong current password on /auth/password is a 401
//   * viewers get 403 on writes
import http from "node:http";

const PORT = Number(process.env.MOCK_PORT ?? 4042);
const state = { verification: "verified", businessName: "Swift Logistics", mustChange: true, role: "admin", employees: [], payrolls: [], users: [{ id: "U-1", email: "ada@example.com", name: "Ada", role: "admin", is_active: true, must_change_password: false }], policy: { enabled: true, max_accrual_pct: 50, absolute_cap_kobo: 5000000, min_draw_kobo: 100000, max_draws_per_period: 4, cooling_off_hours: 24, emergency_floor_kobo: 500000, require_funding_coverage: false, counselling_resource_name: "" } };

const send = (req, res, code, body, extra = {}) => {
  const origin = req.headers.origin ?? "";
  res.writeHead(code, { "content-type": "application/json", ...(origin ? { "access-control-allow-origin": origin, "access-control-allow-headers": "authorization, content-type, idempotency-key", "access-control-allow-methods": "GET,POST,PATCH,PUT,DELETE,OPTIONS" } : {}), ...extra });
  res.end(code === 204 ? undefined : JSON.stringify(body));
};
const COLLECTIONS = ["/api/v1/employees", "/api/v1/payrolls", "/api/v1/funding-account", "/api/v1/policy", "/api/v1/payroll-policy", "/api/v1/users", "/api/v1/time-entries", "/api/v1/onboarding"];

http.createServer((req, res) => {
  if (req.method === "OPTIONS") return send(req, res, 204, {});
  let raw = "";
  req.on("data", (d) => (raw += d));
  req.on("end", () => {
    const body = raw ? JSON.parse(raw) : {};
    const url = req.url.split("?")[0];
    if (req.method === "GET" && COLLECTIONS.includes(url)) return res.writeHead(301, { location: url + "/" }).end(); // no CORS headers, like gin
    if (url === "/healthz" || url === "/readyz") return send(req, res, 200, { status: "ok" });
    if (url === "/api/v1/public/calculator") return send(req, res, 200, { staff_count: 25, haytcharr_pre_funded_fee_kobo: 1575000 });
    if (url === "/api/v1/d2c/signup" && req.method === "POST") {
      return send(req, res, 201, { token: "good-worker-1", expires_in: "8h", org_id: "ORG-D2C-1", employee_id: "EMP-D2C-1", role: "employee" });
    }
    const authed = (req.headers.authorization ?? "").startsWith("Bearer good");
    const isAdmin = state.role === "admin";

    if (url === "/api/v1/auth/login") {
      if (body.password === "wrong") return send(req, res, 401, { error: "invalid credentials" });
      if (body.email === "viewer@example.com") state.role = "viewer";
      return send(req, res, 200, { token: "good1", expires_in: "8h", org_id: "ORG-1", user_id: "U-1", role: state.role, must_change_password: state.mustChange });
    }
    if (url === "/api/v1/auth/password") {
      if (!authed) return send(req, res, 401, { error: "unauthorized" });
      if (body.current_password !== "temp-password-1") return send(req, res, 401, { error: "current password is incorrect" });
      state.mustChange = false;
      return send(req, res, 200, { message: "password changed", token: "good2" });
    }
    if (url === "/api/v1/auth/signup") {
      Object.assign(state, { email: body.email, emailConfirmed: false, verification: "unverified", businessName: body.business_name, role: "admin", mustChange: false });
      return send(req, res, 201, { token: "good-new", expires_in: "8h", org_id: "ORG-2", user_id: "U-9", role: "admin", must_change_password: false });
    }
    // Test-only: what the review-business command does on the real server.
    if (url === "/test/review") { Object.assign(state, body); return send(req, res, 200, {}); }
    if (!authed) return send(req, res, 401, { error: "unauthorized" });
    if (url === "/api/v1/onboarding/email-code") return send(req, res, 202, { message: "check your email" });
    if (url === "/api/v1/onboarding/confirm-email") {
      if (body.code !== "123456") return send(req, res, 400, { error: "that code is wrong or has expired" });
      state.emailConfirmed = true;
      return send(req, res, 200, { email_confirmed: true });
    }
    if (url === "/api/v1/onboarding/") {
      if (req.method === "GET") return send(req, res, 200, { status: state.verification, business_name: state.businessName, email: state.email, email_confirmed: state.emailConfirmed ?? true, ...(state.verification === "rejected" ? { review_note: state.note, details: state.details } : {}) });
      if (!/^\+234\d{10}$/.test(body.owner_phone ?? "")) return send(req, res, 400, { error: "phone must be in international format, e.g. +2348012345678" });
      Object.assign(state, { verification: "pending", details: body });
      return send(req, res, 202, { status: "pending" });
    }
    const premium = /\/(analytics\/|legal-posture|compliance\/report|payrolls\/statutory-schedule)/.test(url);
    if (state.verification !== "verified" && !url.startsWith("/api/v1/worker/") && !url.startsWith("/api/v1/auth/") && (req.method !== "GET" || premium)) {
      state.refused = (state.refused ?? 0) + 1;
      return send(req, res, 403, { error: "finish setting up your business to use this", code: "verification_required" });
    }

    if (url === "/api/v1/employees/") {
      if (req.method === "POST") {
        if (!isAdmin) return send(req, res, 403, { error: "insufficient role" });
        if (!/^\+234\d{10}$/.test(body.phone ?? "")) return send(req, res, 400, { error: "phone must be in international format, e.g. +2348012345678" }); // real server rule
        if (state.employees.some((e) => e.phone === body.phone)) return send(req, res, 409, { error: "an employee with this email or phone already exists" });
        const e = { id: `E${state.employees.length + 1}`, name: body.name, phone: body.phone, email: "****.com", account_number: "****" + body.account_number.slice(-4), bank_code: body.bank_code, salary: body.salary ?? 0, wage_type: body.wage_type, hourly_rate_kobo: body.hourly_rate_kobo ?? 0, is_active: true };
        state.employees.push(e);
        return send(req, res, 201, e);
      }
      return send(req, res, 200, { data: state.employees, page: 1, page_size: 100, total: state.employees.length });
    }
    if (url === "/api/v1/employees/import" && req.method === "POST") {
      if (!isAdmin) return send(req, res, 403, { error: "insufficient role" });
      const lines = String(body.csv ?? "").trim().split(/\r?\n/).slice(1).filter(Boolean);
      const added = lines.map((line, idx) => {
        const [name, email, phone, acct, bank, , wageType, sal, hr] = line.split(",");
        const e = {
          id: `E${state.employees.length + idx + 1}`,
          name,
          phone,
          email: "****" + (email ?? "").slice(-4),
          account_number: "****" + (acct ?? "0000").slice(-4),
          bank_code: bank || "058",
          salary: wageType === "hourly" ? 0 : Number(sal || 0) * 100,
          wage_type: wageType === "hourly" ? "hourly" : "salaried",
          hourly_rate_kobo: wageType === "hourly" ? Number(hr || 0) * 100 : 0,
          is_active: true,
        };
        return e;
      });
      state.employees.push(...added);
      return send(req, res, 201, { imported: added.length, data: added });
    }
    if (url === "/api/v1/payrolls/statutory-schedule") {
      const lines = state.employees.map((e) => {
        const gross = e.wage_type === "hourly" ? e.hourly_rate_kobo * 160 : e.salary;
        const empPen = Math.floor((gross * 800) / 10000);
        const erPen = Math.floor((gross * 1000) / 10000);
        const annualChargeable = Math.max(0, (gross - empPen) * 12);
        const exempt = annualChargeable <= 80000000;
        const paye = exempt ? 0 : Math.floor(((annualChargeable - 80000000) * 1500) / 10000 / 12);
        return {
          employee_id: e.id,
          employee_name: e.name,
          wage_type: e.wage_type,
          monthly_gross_kobo: gross,
          employee_pension_kobo: empPen,
          employer_pension_kobo: erPen,
          nhf_kobo: 0,
          monthly_rent_relief_kobo: 0,
          annual_chargeable_kobo: annualChargeable,
          monthly_paye_kobo: paye,
          net_after_statutory_kobo: gross - empPen - paye,
          tax_exempt_under_800k: exempt,
          labour_act_safe_ewa_cap_kobo: Math.floor((gross * 3333) / 10000),
        };
      });
      return send(req, res, 200, {
        law_basis: "Nigeria Tax Act",
        include_nhf: false,
        active_employees: lines.length,
        tax_exempt_employees: lines.filter((l) => l.tax_exempt_under_800k).length,
        total_monthly_gross_kobo: lines.reduce((s, l) => s + l.monthly_gross_kobo, 0),
        total_employee_pension_kobo: lines.reduce((s, l) => s + l.employee_pension_kobo, 0),
        total_employer_pension_kobo: lines.reduce((s, l) => s + l.employer_pension_kobo, 0),
        total_nhf_kobo: 0,
        total_monthly_paye_kobo: lines.reduce((s, l) => s + l.monthly_paye_kobo, 0),
        total_employer_remittance_kobo: lines.reduce((s, l) => s + l.monthly_paye_kobo + l.employee_pension_kobo + l.employer_pension_kobo, 0),
        lines,
      });
    }
    if (url === "/api/v1/payrolls/") {
      if (req.method === "POST") {
        if (state.payrolls.length) return send(req, res, 409, { error: "payroll for this period already exists" });
        const total = state.employees.reduce((n, e) => n + e.salary, 0);
        state.payrolls.push({ id: "PAY-1", period: body.period, status: "pending", total_amount: total, pending_count: state.employees.length, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), summary: { outcome: "pending", paid_items: 0, failed_items: 0, processing_items: 0, pending_items: state.employees.length, paid_kobo: 0, failed_kobo: 0, stuck: false } });
        return send(req, res, 201, state.payrolls[0]);
      }
      return send(req, res, 200, { data: state.payrolls, page: 1, page_size: 12, total: state.payrolls.length });
    }
    if (url === "/api/v1/payrolls/PAY-1") return send(req, res, 200, { ...state.payrolls[0], items: state.employees.map((e, i) => ({ id: `I${i}`, employee_name: e.name, amount: e.salary, status: "pending", error_message: "", attempt: 1 })) });
    if (url === "/api/v1/funding-account/") return send(req, res, 200, { account: { account_number: "0123456789", account_name: "Swift Logistics", bank_name: "GTBank" }, exposure: { minor: 0, currency: "NGN" } });
    if (url === "/api/v1/billing/pricing") return send(req, res, 200, { payroll_tiers: [{ from_kobo: 0, up_to_kobo: 500000000, rate_bps: 120 }, { from_kobo: 500000000, up_to_kobo: 2000000000, rate_bps: 95 }, { from_kobo: 2000000000, up_to_kobo: 0, rate_bps: 75 }], advance_facilitation_bps: 100, early_funding_rebate_bps: 2500, partner_commission_bps: 1500, transfer_fees: "absorbed", worker_fees: "none", billing_period: "calendar month, Africa/Lagos" });
    if (url === "/api/v1/billing/quote") {
      const amt = Number(new URL(req.url, "http://x").searchParams.get("amount_kobo"));
      return send(req, res, 200, { amount_kobo: amt, fee_kobo: Math.round((amt * 120) / 10000), month_to_date_kobo: 0, total_debit_kobo: 0 });
    }
    if (url === "/api/v1/billing/statement") return send(req, res, 200, { month: "2026-11", payroll: { volume_kobo: 0, lines: [], fee_kobo: 0, effective_bps: 0, payouts: 0 }, advances: { volume_kobo: 0, rate_bps: 100, fee_kobo: 0 }, early_funding_active: false, early_funding_rebate_bps: 2500, early_funding_rebate_kobo: 0, partner_commission_bps: 1500, partner_commission_preview_kobo: 0, total_fee_kobo: 0, transfer_fees_absorbed_kobo: 0, tiers: [{ from_kobo: 0, up_to_kobo: 500000000, rate_bps: 120 }, { from_kobo: 500000000, up_to_kobo: 2000000000, rate_bps: 95 }, { from_kobo: 2000000000, up_to_kobo: 0, rate_bps: 75 }], notes: [] });
    if (url === "/api/v1/analytics/workforce-dependency") return send(req, res, 200, { active_employees: state.employees.length, suppressed: true, suppressed_reason: "fewer than 10 active employees" });
    if (url === "/api/v1/analytics/predictive") return send(req, res, 200, { predicted_amount: 0, risk_level: "Low", message: "Your balance is sufficient for the next payroll cycle." });
    if (url === "/api/v1/time-entries/") return send(req, res, 200, { data: [], total: 0 });
    if (url === "/api/v1/policy/") {
      if (req.method === "PUT") { if (!isAdmin) return send(req, res, 403, { error: "insufficient role" }); Object.assign(state.policy, body); }
      return send(req, res, 200, state.policy);
    }
    if (url === "/api/v1/legal-posture") {
      const capOk = state.policy.max_accrual_pct <= 33;
      const poolOk = !!state.policy.require_funding_coverage;
      const checks = [
        { code: "labour_act_one_third_cap", regulation: "Nigerian Labour Law", title: "Early pay stays within 1/3 (33%) of salary so workers still take good pay home", passed: capOk, action_hint: "Click 'Apply safe preset' below to set the 33% safe limit." },
        { code: "fccpc_non_recourse_employer_pool", regulation: "No Loan-Shark Risk", title: "Workers pay ₦0 fee, and early pay comes only from money in your salary wallet", passed: poolOk, action_hint: "Turn on funding coverage below (also gives you 25% off)." },
        { code: "cbn_dedicated_settlement_custody", regulation: "Safe Bank Wallet", title: "Dedicated salary bank account opened in your business name", passed: true },
        { code: "ndpa_encryption_and_consent", regulation: "Privacy Protected", title: "Staff bank numbers are locked safely, and every worker's permission is saved", passed: true },
      ];
      const passed = checks.filter((c) => c.passed).length;
      return send(req, res, 200, { all_clear: passed === 4, passed_count: passed, total_checks: 4, rebate_active: poolOk, checks });
    }
    if (url === "/api/v1/payroll-policy/") return send(req, res, 200, { overtime_threshold_minutes_per_week: 2400, overtime_multiplier_bps: 15000, night_shift_multiplier_bps: 10000, weekend_shift_multiplier_bps: 10000, holiday_shift_multiplier_bps: 10000 });
    if (url === "/api/v1/users/") {
      if (req.method === "POST") { const u = { id: "U-2", ...body, is_active: true, must_change_password: true }; state.users.push(u); return send(req, res, 201, { user: u, temporary_password: "K7m-q28x-91vP" }); } // gitleaks:allow (made-up password)
      return send(req, res, 200, { users: state.users });
    }
    if (url === "/api/v1/auth/refresh") return send(req, res, 200, { token: "good2" });
    if (url === "/api/v1/worker/wages") return send(req, res, 200, { period: "2026-12", monthly_salary: 12000000, earned_to_date: 6000000, max_advance: 3000000, policy_cap: 3960000, tier_cap: 3960000, outstanding: 0, minimum_draw: 100000, draws_this_month: 0, max_draws: 4 });
    if (url === "/api/v1/worker/advances") return send(req, res, 200, { data: [] });
    if (url === "/api/v1/worker/payslips") return send(req, res, 200, { data: [], page: 1, page_size: 20, total: 0 });
    if (url === "/api/v1/worker/time-entries") return send(req, res, 200, { data: [] });
    if (url === "/api/v1/worker/savings") return send(req, res, 200, { preference: { enabled: false, mode: "fixed_percent", amount: 5 }, balance: 0 });
    if (url === "/api/v1/worker/bills") return send(req, res, 200, { data: [{ id: "B-1", name: "Rent", amount_kobo: 2000000, due_day: 20 }] });
    if (url === "/api/v1/worker/bill-timing") return send(req, res, 200, { as_of: new Date().toISOString(), next_payday: new Date(Date.now() + 7 * 864e5).toISOString(), available: 3000000, total_due_before_payday: 2000000, total_coverable: 2000000, bills: [{ bill: { id: "B-1", name: "Rent", amount_kobo: 2000000, due_day: 20 }, due_date: new Date(Date.now() + 3 * 864e5).toISOString(), mismatched: true, coverable: true }] });
    if (url === "/api/v1/worker/protected-payday") return send(req, res, 200, { protected_payday: body.amount ?? 0, last_changed_at: new Date().toISOString() });
    if (url === "/api/v1/worker/d2c/bank-link/initiate") return send(req, res, 200, { session_token: "sess-mock-1", redirect_url: "http://localhost" });
    if (url === "/api/v1/worker/d2c/bank-link/complete") return send(req, res, 201, { id: "L-1", provider: "demo", status: "linked" });
    if (url === "/api/v1/worker/d2c/bank-link/authorize-debit") return send(req, res, 200, { debit_mandate_ref: "M-1", debit_authorized_at: new Date().toISOString() });
    if (url === "/api/v1/worker/d2c/bank-link/revoke-debit-mandate") return send(req, res, 200, { debit_mandate_revoked_at: new Date().toISOString() });
    if (url === "/api/v1/worker/d2c/bank-link/revoke") return send(req, res, 200, { revoked_at: new Date().toISOString() });
    send(req, res, 404, { error: "not found" });
  });
}).listen(PORT, () => console.log(`mock API on ${PORT}`));
