// A stand-in for the Go API, for UI tests that need no database.
// It copies the REAL server's quirks on purpose, so the UI cannot rely on behaviour the real one lacks:
//   * collection routes only exist WITH a trailing slash (without it: 301, no CORS headers)
//   * a wrong current password on /auth/password is a 401
//   * viewers get 403 on writes
import http from "node:http";

const PORT = Number(process.env.MOCK_PORT ?? 4042);
const state = { mustChange: true, role: "admin", employees: [], payrolls: [], users: [{ id: "U-1", email: "ada@example.com", name: "Ada", role: "admin", is_active: true, must_change_password: false }], policy: { enabled: true, max_accrual_pct: 50, absolute_cap_kobo: 5000000, min_draw_kobo: 100000, max_draws_per_period: 4, cooling_off_hours: 24, emergency_floor_kobo: 500000, require_funding_coverage: false, counselling_resource_name: "" } };

const send = (req, res, code, body, extra = {}) => {
  const origin = req.headers.origin ?? "";
  res.writeHead(code, { "content-type": "application/json", ...(origin ? { "access-control-allow-origin": origin, "access-control-allow-headers": "authorization, content-type, idempotency-key", "access-control-allow-methods": "GET,POST,PATCH,PUT,DELETE,OPTIONS" } : {}), ...extra });
  res.end(code === 204 ? undefined : JSON.stringify(body));
};
const COLLECTIONS = ["/api/v1/employees", "/api/v1/payrolls", "/api/v1/funding-account", "/api/v1/policy", "/api/v1/payroll-policy", "/api/v1/users", "/api/v1/time-entries"];

http.createServer((req, res) => {
  if (req.method === "OPTIONS") return send(req, res, 204, {});
  let raw = "";
  req.on("data", (d) => (raw += d));
  req.on("end", () => {
    const body = raw ? JSON.parse(raw) : {};
    const url = req.url.split("?")[0];
    if (req.method === "GET" && COLLECTIONS.includes(url)) return res.writeHead(301, { location: url + "/" }).end(); // no CORS headers, like gin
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
    if (!authed) return send(req, res, 401, { error: "unauthorized" });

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
    if (url === "/api/v1/billing/quote") return send(req, res, 200, { amount_kobo: Number(new URL(req.url, "http://x").searchParams.get("amount_kobo")), fee_kobo: 1505000, month_to_date_kobo: 0, total_debit_kobo: 0 });
    if (url === "/api/v1/billing/statement") return send(req, res, 200, { month: "2026-11", payroll: { volume_kobo: 0, lines: [], fee_kobo: 0, effective_bps: 0, payouts: 0 }, advances: { volume_kobo: 0, rate_bps: 100, fee_kobo: 0 }, total_fee_kobo: 0, transfer_fees_absorbed_kobo: 0, tiers: [{ from_kobo: 0, up_to_kobo: 500000000, rate_bps: 350 }, { from_kobo: 500000000, up_to_kobo: 1000000000, rate_bps: 300 }, { from_kobo: 1000000000, up_to_kobo: 0, rate_bps: 250 }], notes: [] });
    if (url === "/api/v1/analytics/workforce-dependency") return send(req, res, 200, { active_employees: state.employees.length, suppressed: true, suppressed_reason: "fewer than 10 active employees" });
    if (url === "/api/v1/analytics/predictive") return send(req, res, 200, { predicted_amount: 0, risk_level: "Low", message: "Your balance is sufficient for the next payroll cycle." });
    if (url === "/api/v1/time-entries/") return send(req, res, 200, { data: [], total: 0 });
    if (url === "/api/v1/policy/") {
      if (req.method === "PUT") { if (!isAdmin) return send(req, res, 403, { error: "insufficient role" }); Object.assign(state.policy, body); }
      return send(req, res, 200, state.policy);
    }
    if (url === "/api/v1/payroll-policy/") return send(req, res, 200, { overtime_threshold_minutes_per_week: 2400, overtime_multiplier_bps: 15000, night_shift_multiplier_bps: 10000, weekend_shift_multiplier_bps: 10000, holiday_shift_multiplier_bps: 10000 });
    if (url === "/api/v1/users/") {
      if (req.method === "POST") { const u = { id: "U-2", ...body, is_active: true, must_change_password: true }; state.users.push(u); return send(req, res, 201, { user: u, temporary_password: "K7m-q28x-91vP" }); }
      return send(req, res, 200, { users: state.users });
    }
    send(req, res, 404, { error: "not found" });
  });
}).listen(PORT, () => console.log(`mock API on ${PORT}`));
