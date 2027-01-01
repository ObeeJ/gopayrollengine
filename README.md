<div align="center">
  <img src="https://capsule-render.vercel.app/api?type=waving&color=0:000000,100:1a1a2e&height=160&section=header&text=go-payroll-engine&fontSize=42&fontColor=ffffff&fontAlignY=45&desc=Payroll%20Disbursement%20Infrastructure%20for%20FinTech&descSize=16&descColor=888888&descAlignY=65" width="100%" />
</div>

<br />

<div align="center">

[![CI](https://github.com/ObeeJ/gopayrollengine/actions/workflows/ci.yml/badge.svg)](https://github.com/ObeeJ/gopayrollengine/actions)&nbsp;
![Go](https://img.shields.io/badge/Go_1.25+-00ADD8?style=flat-square&logo=go&logoColor=white)&nbsp;
![Postgres](https://img.shields.io/badge/PostgreSQL_15-4169E1?style=flat-square&logo=postgresql&logoColor=white)&nbsp;
![Redis](https://img.shields.io/badge/Redis_7-DC382D?style=flat-square&logo=redis&logoColor=white)&nbsp;
![License](https://img.shields.io/badge/MIT-white?style=flat-square)

</div>

<br />

<div align="center">
<p><strong>Async bulk salary disbursement engine built to global FinTech production standards.</strong><br/>
PCI DSS · NDPR · SOC 2 · CBN — compliance by design, not by retrofit.</p>
</div>

<br />

---

<br />

## Overview

go-payroll-engine is a backend system for processing bulk payroll disbursements through Monnify. It handles the full lifecycle — from payroll batch creation through background processing, real-time webhook reconciliation, and compliance evidence generation.

The codebase is designed as a reference implementation of what production FinTech infrastructure looks like: every security control, compliance requirement, and observability concern addressed at the architecture level rather than patched in later.

<br />

---

<br />

## Architecture

<br />

```
  Client Request
       │
       ▼
  ┌─────────────────────────────────────────────────────┐
  │  API Layer                                          │
  │                                                     │
  │  Global:    SecurityHeaders → BodyLimit → Logger    │
  │             → Metrics → RateLimit → Recovery        │
  │  Per group: JWTAuth → TenantScope → DataResidency   │
  └────────────────────────┬────────────────────────────┘
                           │
                           ▼
  ┌─────────────────────────────────────────────────────┐
  │  Service Layer                                      │
  │                                                     │
  │  CreatePayroll → DB Transaction → Redis Enqueue     │
  └────────────────────────┬────────────────────────────┘
                           │
                           ▼
  ┌─────────────────────────────────────────────────────┐
  │  Worker Layer                          (Asynq)      │
  │                                                     │
  │  FSM Transition → Employee Hash Map → Monnify API   │
  └────────────────────────┬────────────────────────────┘
                           │
                           ▼
  ┌─────────────────────────────────────────────────────┐
  │  Webhook Handler                                    │
  │                                                     │
  │  HMAC Verify → Bloom Filter → FSM → Atomic Counter  │
  │  → Audit Log → Reconcile Parent Payroll             │
  └─────────────────────────────────────────────────────┘
```

<br />

---

<br />

## Security

<br />

<table>
<thead>
<tr>
<th width="25%">Authentication</th>
<th width="25%">Encryption</th>
<th width="25%">Transport</th>
<th width="25%">Abuse Prevention</th>
</tr>
</thead>
<tbody>
<tr>
<td valign="top">

JWT with org-scoped claims

RBAC role gates

bcrypt cost-12

Timing-safe key comparison

</td>
<td valign="top">

AES-256-GCM on all PII fields

Transparent GORM serializer

Envelope encryption (KEK/DEK)

KMS-ready interface

</td>
<td valign="top">

OWASP security headers

1 MB body size limit

Non-root Docker image

Production startup guards

</td>
<td valign="top">

Token bucket rate limiting

Idempotency keys (Redis, 24h)

Bloom filter deduplication

HMAC-SHA512 webhook verification

</td>
</tr>
</tbody>
</table>

<br />

---

<br />

## Data Integrity

<br />

| Pattern | File | Guarantee |
|:---|:---|:---|
| Finite State Machine | `models/models.go` | Illegal status transitions rejected before any DB write |
| Atomic Counter | `models/models.go` | Webhook reconciliation fires exactly once per batch |
| Hash Map | `workers/payroll_worker.go` | O(1) employee lookup — eliminates N+1 query pattern |
| Bloom Filter | `middleware/bloom.go` | ~99% of duplicate webhooks caught before DB read |
| Append-Only Log | `audit_events` table | Immutable record of every state change — no UPDATE, no DELETE |
| Idempotency Map | `middleware/idempotency.go` | Network retry cannot create duplicate payroll batch |
| Weighted Sliding Window | `services/analytics_service.go` | Cash flow forecast biased toward recent data |
| Envelope Encryption | `models/encryption.go` | PII encrypted at rest, decrypted transparently on read; HMAC blind index for searchable email |
| Postgres Row Level Security | `db/migrations/000008–000011` | Every tenant-scoped table enforces `organization_id = app.org_id` at the DB layer — a forgotten WHERE clause returns zero rows, not another tenant's data |
| Money as Kobo (BIGINT) | `pkg/money/money.go` | All monetary values stored as int64 minor units — no float64 rounding, no silent precision loss |
| FSM CAS Counter Init | `workers/payroll_worker.go` | Worker sets `status=processing` and `pending_count=N` in one atomic UPDATE — closes the race where webhooks arriving during the Monnify call would decrement from 0 |

<br />

---

<br />

## Compliance

<br />

<table>
<thead>
<tr>
<th width="25%">CBN</th>
<th width="25%">NDPR</th>
<th width="25%">SOC 2</th>
<th width="25%">Data Residency</th>
</tr>
</thead>
<tbody>
<tr>
<td valign="top">

BVN verification via Dojah at employee creation.

KYC recorded before any payroll data is stored.

Response hash stored — not the BVN itself.

</td>
<td valign="top">

Append-only consent records per employee per type.

Withdrawal creates a new row — history is never mutated.

Consent expiry enforced at query time.

</td>
<td valign="top">

Daily evidence snapshots to JSON.

One-click compliance report endpoint.

Migration version, audit counts, security checks all captured.

</td>
<td valign="top">

`data_region` field on every organization.

Geo-fencing middleware rejects cross-region requests.

Default region `ng` — zero breaking changes for existing orgs.

</td>
</tr>
</tbody>
</table>

<br />

---

<br />

## Observability

<br />

```
  /metrics  ──→  Prometheus (scrape interval: 15s)
                      │
                      ▼
               Grafana Dashboard
                      │
       ┌──────────────┼──────────────┐
       │              │              │
  HTTP Layer     Payment Layer   Security Layer
       │              │              │
  request rate    Monnify p95    auth failures
  error rate %    success rate   rate limit hits
  latency p95     batch duration  webhook dupes
```

<br />

Start the full observability stack:

```bash
docker compose up
```

The API is not published to the host. Caddy terminates TLS on 80/443 for `PUBLIC_HOST` (default `localhost`, with a locally issued certificate) and forwards to it; set `PUBLIC_HOST` to your DNS name for a real certificate. For local development without TLS, add the override: `docker compose -f docker-compose.yml -f docker-compose.dev.yml up`.

`/metrics` needs `Authorization: Bearer $METRICS_TOKEN` (Prometheus is configured with it), is never forwarded by Caddy, and answers 404 outside development if `METRICS_TOKEN` is unset. Grafana, Prometheus, the exporters, Postgres and Redis listen on `127.0.0.1` only.

| Service | URL |
|:---|:---|
| API (TLS) | https://localhost |
| API (dev override) | http://localhost:28080 |
| Grafana | http://localhost:3000 |
| Prometheus | http://localhost:9090 |

<br />

---

<br />

## Getting Started

<br />

**Prerequisites:** Go 1.25+, Docker, PostgreSQL 15, Redis 7

```bash
# Clone
git clone https://github.com/ObeeJ/gopayrollengine.git
cd go-payroll-engine

# Configure
cp .env.example .env
# Edit .env — set JWT_SECRET, ENCRYPTION_KEK (base64 32 bytes),
# ENCRYPTION_HMAC_KEY (base64 32 bytes), MONNIFY credentials.
# Generate keys: openssl rand -base64 32

# Start infrastructure (Postgres on :5432, Redis on :6379)
docker-compose up db redis -d

# Apply migrations — runs all up.sql files in order
make migrate-up   # or: APP_MODE=api go run cmd/api/main.go (migrates on startup)

# Seed database (creates ORG-DEMO-0001 with 3 employees + 3 months history)
APP_MODE=seed go run cmd/api/main.go

# Start API server
APP_MODE=api go run cmd/api/main.go

# Start background worker (separate terminal)
APP_MODE=worker go run cmd/api/main.go
```

<br />

---

<br />

## Scheduled jobs

<br />

Three background jobs — accrual snapshots, hourly reconciliation, and daily
SOC 2 evidence collection — are each just another `APP_MODE` (see
`cmd/api/main.go`'s switch statement), and `docker-compose up` runs all of
them on schedule via a dedicated `scheduler` service:

```bash
docker-compose up scheduler
```

It's a separate image (`Dockerfile.scheduler`) from the API/worker's
distroless one, built from the same static binary but on Alpine so it can
run `crond` — the main image has no shell and can't. The schedule itself
lives in `config/scheduler-crontab`; see its own comments for the times
chosen and for why `collect-d2c-debits` isn't scheduled yet (no live
banklink aggregator to run it against outside `MOCK_MODE`).

Under `MOCK_MODE` a D2C worker can be taken end to end: the demo bank provider
invents four monthly ₦250,000 salary credits for a linked mock account (so a
payday is predictable) and honours a mandate across processes. To reach a
predicted payday without waiting, run the sweep as of a later day:
`APP_MODE=collect-d2c-debits D2C_SWEEP_AS_OF=2026-11-12 ./payroll` (the override
is ignored outside `MOCK_MODE`, which `cmd/api` refuses outside development/test).
`scripts/e2e/run_live_e2e.sh` drives this: advance, payout, repayment debit,
debit callback, settlement.

```bash
# See what actually ran and when
docker-compose logs -f scheduler
```

<br />

---

<br />

## API

<br />

**Authentication**

Onboard an employer with the operator mode (run as a role that can write `organizations`; prints the first admin's one-time password once):

```bash
APP_MODE=create-org ORG_NAME="Swift Logistics Ltd" ADMIN_EMAIL=ada@swift.example ./payroll
```

Businesses can also sign up by themselves (`/auth/signup`). Those start **unverified**: every employer change, worker advances, and the premium reads (`/analytics/*`, `/legal-posture`, `/payrolls/statutory-schedule`, `/compliance/report`) answer `403 {"code":"verification_required"}` until an operator approves them. Organizations made with `create-org`, and all that existed before migration 000036, are already verified.

```bash
APP_MODE=review-business ./payroll                       # who is waiting
APP_MODE=review-business ORG_ID=ORG-1234abcd ./payroll   # what they sent
APP_MODE=review-business ORG_ID=ORG-1234abcd DECISION=approve REVIEWER=ada ./payroll
APP_MODE=review-business ORG_ID=ORG-1234abcd DECISION=reject REVIEWER=ada NOTE="The CAC number belongs to another name" ./payroll
```

`reject` also locks a verified business again, at once, including payouts already waiting in the queue: each worker checks again before it calls a bank. Advances and grants are held and retried for a while; a payroll becomes `failed` with nothing sent, and can be retried after approval. The business sees `NOTE`.

| Method | Path | Description |
|:---|:---|:---|
| `POST` | `/api/v1/auth/login` | Employer login — `{email, password}` for a named person (preferred) or `{org_id, password}` for the legacy shared org password. 5 attempts/min per IP |
| `POST` | `/api/v1/auth/signup` | Public: `{business_name, email, password}` opens an unverified business and signs its first admin in. Always answers the same, even if the email already has an account; only that inbox is told. Rate limited like login |
| `POST` | `/api/v1/onboarding/email-code`, `/api/v1/onboarding/confirm-email` | Send the 6-digit code again / confirm the email with `{code}`. Needed before the business details can be sent. Uses ZeptoMail: `ZEPTOMAIL_TOKEN` + `MAIL_FROM` |
| `GET/POST` | `/api/v1/onboarding/` | Verification status / admin sends the business details for review |
| `POST` | `/api/v1/auth/password` | A person changes their own password. A session started with a temporary password can do nothing else until this succeeds |
| `GET/POST` | `/api/v1/users/` | Admin: list the organisation's people / add one (role `admin`, `viewer` or `compliance`). The one-time temporary password is returned once |
| `PATCH` | `/api/v1/users/:id` | Admin: change role or `is_active`. Deactivation revokes live tokens immediately; an org can never be left without an active admin |
| `POST` | `/api/v1/users/:id/reset-password` | Admin: issue a new one-time password |
| `POST` | `/api/v1/auth/refresh` | Refresh an employer token — only while the org is active, max 24h from login |
| `POST` | `/api/v1/worker/auth/otp` | Send a worker a 6-digit login code by SMS (503 unless an SMS gateway is configured: `TERMII_API_KEY` + `TERMII_SENDER_ID`) |
| `POST` | `/api/v1/worker/auth/login` | Worker login — phone + OTP; codes are single-use, 5 min, 5 guesses |
| `GET` | `/api/v1/worker/payslips` | The worker's own payroll lines, newest first: period, gross, advances recovered, savings, net, and whether the money has landed |

**Employees**

| Method | Path | Description |
|:---|:---|:---|
| `POST` | `/api/v1/employees/` | Create employee — BVN verified, consent recorded, PII encrypted; optional `phone` (E.164) creates the worker's app login |
| `GET` | `/api/v1/employees/` | List employees (paginated; bank details masked) |
| `PATCH` | `/api/v1/employees/:id` | Admin: change name, email, phone (the worker's login), bank details, salary or hourly rate. Unknown fields are refused; changes are audited with PII masked; a corrected account applies to the next payment, including a retry. Changing bank details or the phone texts the worker (best effort) |

**Payroll**

| Method | Path | Description |
|:---|:---|:---|
| `POST` | `/api/v1/payrolls/` | Initiate batch — idempotent, queued async |
| `GET` | `/api/v1/payrolls/` | Payroll history, newest first, paginated, with each batch's outcome |
| `GET` | `/api/v1/payrolls/:id` | Batch status, all payment lines, and `summary` (`outcome`: `paid` / `partially_paid` / `in_progress` / `failed`, counts, amounts, `stuck`) |
| `POST` | `/api/v1/payrolls/:id/retry` | Admin: resend only the failed lines of a failed batch, as a new attempt under a new bank reference. Paid lines are never re-sent |
| `POST` | `/api/v1/payrolls/:id/items/:item_id/resolve` | Admin: settle a payment whose bank callback is overdue (`PAYROLL_STUCK_AFTER`, default 2h). Reason required; marking one `failed` also needs evidence, because a retry of a payment that actually succeeded pays twice |

**Analytics & Compliance**

| Method | Path | Description |
|:---|:---|:---|
| `GET` | `/api/v1/analytics/predictive` | Cash flow forecast with risk level |
| `POST` | `/api/v1/consent/` | Record NDPR consent |
| `GET` | `/api/v1/consent/:employee_id` | Full consent history |
| `GET` | `/api/v1/compliance/report` | 30-day SOC 2 / CBN evidence bundle — requires `role=compliance` |

**Infrastructure**

| Method | Path | Description |
|:---|:---|:---|
| `POST` | `/api/v1/webhooks/monnify` | Disbursement reconciliation — HMAC verified |
| `GET` | `/healthz` | Liveness probe |
| `GET` | `/readyz` | Readiness — checks DB, Redis, encryption key |
| `GET` | `/metrics` | Prometheus scrape endpoint |

<br />

---

<br />

## Stack

<br />

<div align="center">

![Go](https://img.shields.io/badge/Go-00ADD8?style=for-the-badge&logo=go&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-DC382D?style=for-the-badge&logo=redis&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)
![Prometheus](https://img.shields.io/badge/Prometheus-E6522C?style=for-the-badge&logo=prometheus&logoColor=white)
![Grafana](https://img.shields.io/badge/Grafana-F46800?style=for-the-badge&logo=grafana&logoColor=white)
![GitHub Actions](https://img.shields.io/badge/GitHub_Actions-2088FF?style=for-the-badge&logo=github-actions&logoColor=white)

</div>

<br />

| Layer | Technology |
|:---|:---|
| Language | Go 1.25+ |
| Web framework | Gin |
| ORM | GORM |
| Background jobs | Asynq |
| Migrations | golang-migrate |
| Auth | golang-jwt/jwt/v5 |
| Metrics | Prometheus + Grafana |
| Payment gateway | Monnify |
| KYC | Dojah |

<br />

---

<br />

## Project Structure

<br />

```
go-payroll-engine/
├── cmd/api/                    # Entrypoint — api | worker | seed | collect-evidence
├── config/                     # Prometheus config, Grafana dashboard
├── internal/
│   ├── api/
│   │   ├── handlers/           # auth, employees, payrolls, webhooks, compliance
│   │   ├── middleware/         # jwt, ratelimit, idempotency, bloom, residency, logger
│   │   └── routes.go
│   ├── db/
│   │   └── migrations/         # 000001 → 000012 versioned SQL (RLS, Kobo, encryption, indexes)
│   ├── integrations/
│   │   └── monnify/            # bulk transfer + wallet balance (mock-aware)
│   ├── models/                 # GORM models, FSM, encryption, audit log
│   ├── observability/          # Prometheus metric definitions
│   ├── services/               # payroll, analytics, BVN, SOC 2 collector
│   └── workers/                # Asynq handlers, Redis client, Asynq client
└── pkg/
    └── money/                  # Kobo type — integer arithmetic, banker's rounding
```

<br />

---

<br />

## Testing

<br />

The `Makefile` wraps every step. Integration tests need a Postgres instance with all migrations applied; the targets below handle both.

```bash
# Boot the test database (port 5433) and apply migrations
make bootstrap

# Unit tests only
make test

# Unit + integration (against the bootstrapped database)
make test-integration

# With race detector
make test-race

# Aggregate coverage
make cover
```

Integration tests are gated behind the `integration` build tag and live alongside the code they exercise (`*_integration_test.go`). They prove the RLS policy blocks cross-tenant reads/writes, the webhook handler reconciles exactly once under concurrent fire, and the worker initializes its counter before the Monnify call.

<br />

---

<br />

<div align="center">

MIT License

<br />

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:1a1a2e,100:000000&height=100&section=footer" width="100%" />

</div>
