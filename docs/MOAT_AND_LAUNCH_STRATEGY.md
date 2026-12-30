# Haytcharr — Moat, Mutual-Benefit Economics, SWOT & Grassroots-to-SME Strategy

## 1. The Core Moat: The "Mutual-Benefit Closed Loop"

Most players in Nigerian payroll & Earned Wage Access (EWA) fall into one of two traps:
1. **Enterprise HRIS bloat** (e.g. SeamlessHR): Quote-gated, built for salaried corporate headquarters, intimidating for a 25-person clinic, bakery, hotel, or school.
2. **Predatory / worker-fee EWA or fragile float custody** (e.g. payday loan apps charging workers 15–30%/month, or legacy payroll startups like Bento Africa that collapsed under tax/remittance compliance trust failures).

**Haytcharr's moat keeps the exact same product idea (Payroll + EWA) while making every participant make or save money simultaneously:**

| Participant | How They Win & Make/Save Money | Why Competitors Struggle to Copy It |
|---|---|---|
| **Business Owner (SME)** | Base marginal rate dropped from `3.50%` to **`1.20% → 0.95% → 0.75%`**, PLUS a **25% Early-Funding Pool Rebate** (`0.90%` effective!) when they pre-fund their Monnify settlement pool. Zero bank transfer charges (absorbed by us). Zero credit/runaway advance risk (advisory-locked netting). | Per-seat SaaS tools charge fixed fees even when shifts shrink; standalone EWA tools don't control the payroll netting lock. |
| **HR / Shop Manager** | **10-second Excel/CSV bulk upload** (even fixes Excel's stripped leading zeros on NUBANs & bank codes!), plain-English screens (zero accounting imposter syndrome), and **1-click Nigeria Tax Act PAYE & Pension CSV schedules**. | Enterprise HR tools require weeks of implementation and jargon-heavy setup. |
| **Staff / Workers** | **₦0 withdrawal fee forever**, **Payday Bill-Timing Assistant** (flags bills due before payday so they only draw what closes the timing gap), automated payday savings, and **automatic ₦0 PAYE tax protection** for chargeable income up to **₦800,000/year** (~₦72k/mo gross). | Loan apps and worker-fee EWA platforms depend on worker fees to survive; dropping worker fees to ₦0 breaks their business model. |
| **Local Accountants, HR Consultants & Ward Agents** | **15% recurring monthly revenue share** (`PartnerCommissionBps = 1500`) on net platform fees for every local business they onboard and support. | Turns local bookkeepers and LGA trade-association secretaries from gatekeepers into a commissioned salesforce with near-zero upfront CAC. |
| **Haytcharr (Us)** | **4 compounding revenue streams:** (1) high-retention payroll volume fee (`0.90%–1.20%`), (2) `1.00%` employer-paid EWA benefit fee with **0% default risk**, (3) net partner-bank/MMF treasury spread on pre-funded pools (shared via the 25% rebate), and (4) near-zero CAC distribution via 15% commissioned ward/accountant partners. | High volume + zero balance-sheet credit loss + negative working-capital cycle. |

---

## 2. Competitor & Comparative Matrix (Nigeria 2025/2026)

| Dimension | Excel + Bank Bulk Upload | SeamlessHR | PaidHR / WadataHR | Earnipay | **Haytcharr (MVP)** |
|---|---|---|---|---|---|
| **Target segment** | Micro / manual SMEs | Mid-market & Enterprise | White-collar SMEs (20–200) | Employer finance & EWA | **Grassroots wards/LGAs (shift + salaried) up to 500-staff SMEs** |
| **Pricing** | "Free" + bank fees + human errors | Custom enterprise quote | ~₦2,000/staff/mo | Worker withdrawal fees + B2B fees | **1.20% → 0.75% (0.90% effective pre-funded), bank fees absorbed** |
| **Worker EWA fee** | N/A (WhatsApp IOU notes) | Add-on / partner | Tiered / add-on | Nominal fee per worker draw | **₦0 to worker forever** |
| **Hourly, shifts & overtime** | Broken formulas | Heavy module | Basic | Limited | **First-class: approved timesheets → real-time EWA accrual + shift multipliers** |
| **Nigeria Tax Act (₦800k 0% band)** | Manual / outdated CRA | Yes | Yes | Partial | **Built-in 1-click PAYE + Pension (8%/10%) + NHF CSV schedule** |
| **Grassroots distribution** | None | Direct enterprise sales | Digital + outbound | B2B sales | **15% recurring share for local bookkeepers & ward partners** |

---

## 3. SWOT Analysis

### Strengths (Proven in Code)
- **Bank-grade money integrity:** Double-entry ledger in integer `money.Kobo` (zero floats), PostgreSQL Row-Level Security (`WithOrgScope`), `pg_advisory_xact_lock` preventing advance-vs-payroll races, and hourly Monnify drift reconciliation.
- **Hourly + Salaried unification:** Working-day accrual (Mon–Fri) for salaried staff plus approved-timesheet accrual with night/weekend/holiday/overtime multipliers for shift workers.
- **Zero-jargon UX:** Plain everyday English across employer and worker screens, plus 1-click Excel CSV import that repairs Excel formatting quirks automatically.

### Weaknesses (Honest Current Gaps)
- **Statutory tax remittance is export-ready, not direct-debits to LIRS/FIRS/PFAs yet:** We generate the exact Nigeria Tax Act PAYE & Pension CSV schedule, which the business or their accountant remits; direct PFA/tax-authority API pipes are Phase 2.
- **D2C open-market advances are gated off outside `MOCK_MODE`:** No live Mono/Okra direct-debit mandate provider is wired yet (intentionally returns `503` in prod so fake links never happen).
- **NGN-only payout rail today:** Monnify settles NGN; multi-currency orgs require Flutterwave/Paystack/Wise provider adapters.

### Opportunities
- **Post-Bento trust vacuum:** Nigerian SMEs want transparent, verifiable custody where funds sit in dedicated Monnify reserved accounts and every kobo reconciles hourly.
- **Hourly & shift economy:** Clinics, pharmacies, private schools, hospitality, security guards, retail chains, and light manufacturing across Nigerian LGAs are underserved by white-collar HR SaaS.
- **Nigeria Tax Act transition:** Thousands of SMEs still use outdated CRA formulas and accidentally over-tax entry-level workers earning under ₦800k/year chargeable. Our free statutory schedule check is an instant wedge.

### Threats
- **Regulatory reclassification (FCCPC / CBN):** Avoided by keeping worker fees at **₦0**, funding draws from the **employer's own pre-funded payroll pool**, and enforcing Labour Act consent + deduction caps (see Section 4).
- **SME mortality & bank callback delays:** Mitigated via pre-funded pools, idempotent retries, and admin overdue-item resolution (`PAYROLL_STUCK_AFTER`).

---

## 4. Legal & Regulatory Shield (Avoiding Legal Issues in Nigeria)

1. **FCCPC Digital Lending Regulations Compliance:**
   - Predatory lending rules target consumer credit charging interest/fees with aggressive debt recovery.
   - **Our structural shield:** In employer-funded pool mode (`RequireFundingCoverage = true`), the employer advances *already-earned wages* from their own dedicated Monnify pool at **₦0 cost to the worker**, non-recourse beyond automatic payroll netting. *(Note: before turning on balance-sheet lending or D2C consumer debits, obtain formal FCCPC Digital Lending registration or partner under a BOFIA-licensed bank/MFB).*
2. **Nigerian Labour Act (Cap L1, Section 5 — Wage Deductions):**
   - Requires explicit worker consent for deductions and caps total deductions at **one-third (33.3%)** of wages.
   - **Built into MVP:** Explicit `ConsentRecord` audit trail (`ewa_access`, `ewa_deduction`, `payroll_processing`) + **1-click "33% Labour Act Safe Preset"** in Policy & Funding + per-employee 1/3 cap check in the Statutory Schedule.
3. **CBN / BOFIA Fund Custody:**
   - Haytcharr never commingles customer funds in an unlicensed personal account; funds sit in regulated **Monnify reserved settlement accounts**, and any float yield sharing (the 25% Early-Funding Rebate) must operate via licensed partner-bank / SEC-regulated Money Market Fund sweep agreements.
4. **Nigeria Data Protection Act (NDPA 2023):**
   - BVN is verified asynchronously and never stored in plaintext; PII (`Email`, `AccountNumber`, `BankCode`) uses AES-GCM envelope encryption (`EncryptedString`) + HMAC lookup + PostgreSQL RLS tenant isolation + data-residency middleware.

---

## 5. Grassroots (Ward → LGA → City SME) Go-To-Market & Zero-Imposter-Syndrome Playbook

### Eliminating Imposter Syndrome (For Both You & Your Users)
- **For users (shop owners, school bursars, clinic admins):** No frightening ERP menus. Buttons say *"Upload CSV"*, *"Run Payroll"*, *"Apply safe preset"*, and *"Save a little each payday"*. Mistakes in Excel uploads never break anything — the app politely points to the exact row before importing anyone.
- **For you (founder confidence):** Every financial claim on your landing page is backed by real database locks, double-entry kobo math, SOC 2 daily evidence collectors, and passing automated tests. Lead with a **free "Nigeria Tax Act Over-Taxation Check"**: upload their staff sheet and show them in 30 seconds how many entry-level staff qualify for **₦0 PAYE tax** under the ₦800k threshold.

### Bottom-Up Distribution Ladder
1. **Ward Level (10–30 staff):** Private primary/secondary schools, maternity clinics, pharmacies, bakeries, hotels, and pure-water/block factories.
   - *Channel:* Local bookkeepers, tax preparers, and micro-accountants who already prepare monthly sheets for 5–15 local businesses. Pay them the **15% recurring partner share** automatically.
2. **LGA Level (30–100 staff):** Trade associations, private hospital networks, security & cleaning agencies, logistics depots, and hospitality groups.
   - *Wedge:* **Approved timesheets + shift multipliers + ₦0-fee worker EWA** stops mid-month staff turnover and WhatsApp loan begging.
3. **Urban Mid-Market SMEs (100–500 staff):** Multi-branch retail, tech-enabled operations, and manufacturing.
   - *Wedge:* **0.90% → 0.56% effective pre-funded rate** (beating ₦2,000/seat SaaS at scale) + SOC 2 audit evidence + hourly Monnify reconciliation.
