# Haytcharr web

Employer dashboard and worker portal for the payroll engine. Next.js 16 (App Router), React 19,
Tailwind 4, **pnpm**. Forms: react-hook-form + zod. State: zustand. Server data: TanStack Query.
The browser calls the Go API **directly** (no Next.js proxy), so the API must allow this origin.

## Run it

```bash
cp .env.example .env.local          # NEXT_PUBLIC_API_URL=http://localhost:8080
pnpm install
pnpm dev                            # http://localhost:4041
```

The Go API needs `CORS_ALLOWED_ORIGINS=http://localhost:4041` (see `../.env.example`).

## Screens

| Area | Routes |
|---|---|
| Sign in / set password | `/sign-in`, `/set-password` |
| Overview | `/overview` |
| Staff (list, add, edit, hardship grant, consent, terminate) | `/staff`, `/staff/new`, `/staff/view?id=…` |
| Payroll (run, history, resend failed, resolve stuck, timesheets) | `/payroll` |
| Policy & Funding (advance rules, hourly pay rules, funding account) | `/policy` |
| Insights (forecast, staff reliance, compliance report) | `/insights` |
| Billing (rate card, this month's statement) | `/billing` |
| Settings (profile, team access, one-time passwords) | `/settings` |
| Worker portal (sign in by SMS code, earned pay, advances, payslips, timesheets, savings, bills) | `/worker`, `/worker/sign-in` |

Design source: the Figma export in `~/Downloads/Untitled.pdf`. Brand: one colour (`#0B6B4D`) + white.

## Tests

```bash
pnpm test           # Jest: money maths, forms/rules, API helper, stores, UI components
pnpm typecheck      # next typegen && tsc
pnpm lint
pnpm e2e:mock       # builds the app, serves it with wrangler, runs a browser flow against a fake API (no database)
E2E_EMAIL=… E2E_PASSWORD=… E2E_WEBHOOK_SECRET=… E2E_API_LOG=… pnpm e2e:live
                    # browser -> Next -> real Go API -> Postgres/Redis (see e2e/live.mjs header)
```

`e2e:mock` uses `e2e/mock-api.mjs`, which copies the real server's quirks on purpose (collection routes
redirect without a trailing slash, a wrong current password is a 401, local phone numbers are rejected).

## Things to know

- **Trailing slashes.** The Go router answers collection routes only with a trailing slash (`/employees/`)
  and redirects otherwise; browsers drop that redirect cross-origin. Keep the slash in `src/hooks/queries.ts`.
- **Money is kobo** end to end. Use `formatNaira` for display and `parseNairaToKobo` for input; never floats.
- **Idempotency.** Money-moving calls send an `Idempotency-Key`. The caller keeps the same key until the
  action succeeds, so a retry after a timeout cannot pay twice.
- **Token storage.** The JWT is kept in `localStorage` (zustand persist). Keep third-party scripts off these pages.
- **Phone numbers.** The API wants E.164 (`+234…`); the UI accepts `08…` and converts.
- **Known limits.** Staff list and run-payroll preview read the first 100 staff; there is no API for recent
  activity, a funding balance, or a bank list (the bank picker uses a small built-in list).
