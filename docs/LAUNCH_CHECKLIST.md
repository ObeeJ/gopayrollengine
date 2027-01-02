# Haytcharr — Day-1 Production Launch Runbook (Plain-English Guide)

Follow these 5 steps in order before inviting your first paying shop, school, clinic, or SME.

---

## Step 1: Generate Your Secret Keys (Do This Once & Back Them Up!)

Run these commands on your computer and save the outputs in a password manager (1Password / Bitwarden).
**Warning:** If you ever lose `ENCRYPTION_KEK`, encrypted staff emails and bank account numbers in your database cannot be unlocked.

```bash
# 1. JWT_SECRET (signs login sessions)
openssl rand -base64 64

# 2. ENCRYPTION_KEK (32-byte key that encrypts staff bank numbers & emails)
openssl rand -base64 32

# 3. ENCRYPTION_HMAC_KEY (separate 32-byte key for searching emails safely)
openssl rand -base64 32

# 4. APP_API_KEY & METRICS_TOKEN
openssl rand -hex 32
openssl rand -hex 32
```

---

## Step 2: Production Environment Variables (`.env` on Your Server)

### Backend Go Server (`api`, `worker`, and `scheduler`)
```dotenv
# Core environment — NEVER set MOCK_MODE=true in production
APP_ENV=production
MOCK_MODE=false
PORT=8080

# Exact URL of your Next.js frontend (no trailing slash, no wildcard *)
CORS_ALLOWED_ORIGINS=https://app.haytcharr.com

# Reverse proxy IP/CIDR. REQUIRED behind a host's proxy (Railway, Render, Caddy): without it
# every visitor counts as one person, and sign-in allows only about 10 tries a minute for everybody.
# TRUSTED_PROXIES=127.0.0.1

# Database — IMPORTANT: connect the app as `payroll_app` (NOSUPERUSER), NOT `postgres`,
# so PostgreSQL Row-Level Security (RLS) strictly isolates every business!
# Supabase: use the SESSION pooler (port 5432), not the transaction pooler (6543).
DATABASE_URL=postgresql://payroll_app.PROJECT_REF:STRONG_DB_PASSWORD@YOUR_POOLER_HOST:5432/postgres?sslmode=require
# Owner login, used only to apply new migrations each time the server starts.
MIGRATION_DATABASE_URL=postgresql://postgres.PROJECT_REF:OWNER_PASSWORD@YOUR_POOLER_HOST:5432/postgres?sslmode=require
# Per running part. API + worker + scheduler, doubled during a deploy, must fit the pooler's limit.
DB_MAX_OPEN_CONNS=5
# Host and port only. A redis:// address does not work here.
REDIS_URL=YOUR_REDIS_HOST:6379
REDIS_PASSWORD=STRONG_REDIS_PASSWORD
MIGRATIONS_PATH=file:///internal/db/migrations

# Secrets from Step 1
APP_API_KEY=PASTE_FROM_STEP_1
JWT_SECRET=PASTE_FROM_STEP_1
ENCRYPTION_KEK=PASTE_FROM_STEP_1
ENCRYPTION_HMAC_KEY=PASTE_FROM_STEP_1
METRICS_TOKEN=PASTE_FROM_STEP_1

# Monnify LIVE Naira Rail (note: change sandbox URL to https://api.monnify.com!)
MONNIFY_BASE_URL=https://api.monnify.com
MONNIFY_API_KEY=YOUR_LIVE_MONNIFY_API_KEY
MONNIFY_SECRET_KEY=YOUR_LIVE_MONNIFY_SECRET_KEY
MONNIFY_SOURCE_WALLET=YOUR_MONNIFY_WALLET_ACCOUNT_NUMBER
MONNIFY_CONTRACT_CODE=YOUR_MONNIFY_CONTRACT_CODE

# Optional Backup Naira Rail (Paystack — disable transfer OTP in Paystack dashboard first)
PAYSTACK_BASE_URL=https://api.paystack.co
PAYSTACK_SECRET_KEY=

# Termii SMS (Required so workers receive login OTP codes on their phones!)
# Ask Termii to whitelist the sender ID for the DND (transactional) route first; codes are sent on that route.
# Texts carry login codes and pay-change warnings only. Everything less urgent goes by email.
TERMII_BASE_URL=https://api.ng.termii.com
TERMII_API_KEY=YOUR_LIVE_TERMII_API_KEY
TERMII_SENDER_ID=Haytcharr

# ZeptoMail (Required so new businesses receive the code that confirms their email!)
# Verify your domain in ZeptoMail first; MAIL_FROM must be an address on it.
ZEPTOMAIL_TOKEN=YOUR_LIVE_ZEPTOMAIL_SEND_MAIL_TOKEN
MAIL_FROM=YOUR_SENDING_ADDRESS

# Dojah BVN Name Verification
DOJAH_API_KEY=YOUR_LIVE_DOJAH_API_KEY
DOJAH_APP_ID=YOUR_LIVE_DOJAH_APP_ID

# Operations & Guardrails
DATA_REGIONS=ng
PAYROLL_STUCK_AFTER=2h
PROVIDER_TRANSFER_FEE_KOBO=2500
RECONCILIATION_DRIFT_THRESHOLD_KOBO=100000
```

### Database (Supabase)
Once per new database, before the first start, run `config/supabase-lockdown.sql` (the command is at the top of that
file). It shuts Supabase's public key out and creates the `payroll_app` login. After that, migrations are automatic:
the server applies new ones each time it starts, and refuses to start if one fails.

### Website (`web/`), on Cloudflare
Cloudflare watches this GitHub project and publishes the website by itself every time `main` changes. It runs the
type, style and unit checks first and publishes nothing if one fails. No token to create.

One-time setup, in the Cloudflare dashboard: **Workers & Pages → Create application → GitHub**, choose
`gopayrollengine`, then:

| Setting | Value |
|---|---|
| Project name | `haytcharr` |
| Production branch | `main` |
| Root directory | `web` |
| Build command | `pnpm build:cloudflare` |
| Deploy command | `npx wrangler@4.142.0 deploy` |

Turn off builds for other branches, then **Save and Deploy**.

When the API server is live:
1. In that project's **Settings → Build → Build variables**, add `NEXT_PUBLIC_API_URL` with the server's address, for
   example `https://api.haytcharr.com`. Until then the website says accounts are not open yet.
2. Put the website's address in `CORS_ALLOWED_ORIGINS` on the API server.
3. Run the build again, because the address is built into the files.

When the domain is on Cloudflare: turn on the `routes` line in `web/wrangler.jsonc`, then in the dashboard for that
domain turn on **Security → Bots → Bot Fight Mode**. It does not work on a `workers.dev` address.

---

## Step 3: Make Sure All 3 Backend Services + Webhook Are Running

In production (`docker-compose.yml` or Render/Fly/VPS), make sure these are all live:
1. **API Server (`APP_MODE=api`)** — check `https://api.haytcharr.com/healthz` and `/readyz` both return `200 OK`.
2. **Background Worker (`APP_MODE=worker`)** — processes bank payouts, early-pay transfers, hardship grants, and BVN checks. *(Without this worker running, payrolls stay "Queued" and never leave the bank!)*
3. **Scheduler (`Dockerfile.scheduler`)** — runs hourly Monnify balance drift checks (`APP_MODE=reconcile`), daily accrual snapshots (`APP_MODE=snapshot-accruals`), and daily audit evidence (`APP_MODE=collect-evidence`).
4. **Monnify Dashboard Webhook URL:** Paste `https://api.haytcharr.com/api/v1/webhooks/monnify` into your Monnify Live Dashboard so wallet deposits and salary transfer confirmations update automatically.

---

## Step 4: Create Your First Business Account

Run the one-shot `create-org` command on your server (it prints a one-time password that the business owner changes on first sign-in):

```bash
APP_MODE=create-org \
ORG_NAME="Oluwa Stores Ltd" \
ORG_CURRENCY="NGN" \
ADMIN_EMAIL="owner@oluwastores.ng" \
./api
```

Before launch, sign up once with your own email and check that the 6-digit code really arrives.

Businesses that sign up on the website by themselves wait for you to approve them. Approval is refused until someone there has confirmed their email. Nobody is alerted yet, so look every day with `APP_MODE=review-business ./api` (see the README for approve and reject).

---

## Step 5: The ₦2,000 Real-Money Smoke Test (Before Inviting Customers)

1. Sign in at `/sign-in` using the email and temporary password from Step 4, and choose your permanent password.
2. Go to **Policy & Funding**, click **Apply safe preset** (33% limit + 25% discount) and **Save**, then create your dedicated **Monnify Salary Wallet**.
3. Transfer **₦2,500** from your personal bank app into that new Monnify wallet account number.
4. Go to **Staff**, add yourself (`₦2,000` monthly salary, your real phone number and Nigerian bank account).
5. Open `/worker/sign-in` on your phone, receive the **real Termii SMS code**, and collect **₦500 early pay** — confirm ₦500 lands in your bank account at **₦0 fee**.
6. Back in the employer dashboard, click **Run Payroll** — confirm the app automatically deducts the ₦500 early pay, sends the remaining **₦1,500** to your bank account, and marks your salary **Paid**.

Once all 6 checks succeed with real bank alerts, **you are 100% cleared for public launch.**
