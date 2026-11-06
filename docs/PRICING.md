# Pricing & revenue model

Status: **decided and implemented as a read-only statement** (`internal/services/pricing.go`,
`GET /api/v1/billing/*`). Nothing is charged yet — see "What is not built".

## The decision

Charge the **employer** on **money actually disbursed as salary**, not per head.

| Monthly salary disbursed | Rate on that slice |
|---|---|
| ₦0 – ₦5M | 3.5% |
| ₦5M – ₦10M | 3.0% |
| above ₦10M | 2.5% |

- **Marginal, like tax brackets.** Each slice pays its own rate, so crossing ₦5M never makes the
  whole bill jump. A ₦25M month costs ₦175k + ₦150k + ₦375k = **₦700k (2.8% effective)**.
- **Calendar month, Lagos time.** Splitting one month's pay into several runs cannot change the bill
  (tested: `TestIncrementalFeeSumsToMonthlyTotal`).
- **We absorb bank transfer charges.** They are never added to the bill. We show the employer how
  many transfer fees they did *not* pay, which is the selling point.
- **Paid-only.** Only payouts the bank confirmed count. Failed payouts are free until they succeed.
- **Workers pay nothing. Ever.**

### Why volume, not headcount
Per-head pricing taxes the employer for hiring and punishes low-wage, high-headcount firms (our core
market). Volume-based pricing grows with the customer's own growth, the volume discount rewards the
larger employers who are hardest to win, and it is easy to explain: "a few percent of the salaries we
move for you".

## Second revenue line: advance facilitation — 1.00% of advances funded, billed to the employer

Earned-wage advances are the feature competitors can't copy cheaply. The employer pays 1% of the
advance volume as a staff-benefit cost. The worker pays 0.

- **Why it can be this cheap:** our credit loss is ~zero. Every advance is netted out of the same
  payroll we run (`SettleAdvancesForPayrollItem`), inside one transaction. A lender must price in
  defaults; we don't.
- **Regulatory posture:** a fee to the *employer* is not a fee to the *worker*, but this still sits
  next to lending rules. **Get counsel sign-off before turning on billing** (`docs/EWA_ROADMAP.md` §7).

## Unit economics (illustrative — assumptions are stated, not measured)

A 100-person employer, average salary ₦150,000 → ₦15M disbursed per month:

- Payroll fee: ₦175k + ₦150k + (₦5M × 2.5% = ₦125k) = **₦450,000 / month**
- Our bank transfer cost, absorbed: 100 × ₦25 (assumed, `PROVIDER_TRANSFER_FEE_KOBO`) = **₦2,500**
- If 20 staff take a ₦40,000 advance each month: ₦800k × 1% = **₦8,000**

Gross margin on the payroll line is above 99% before infrastructure, KYC, support and sales.
*Missing data:* real provider fee schedule, KYC cost per hire, CAC, churn. Do not quote margins
externally until those are measured.

Guard rail in tests: even the cheapest band (2.5%) on the smallest realistic salary (₦30,000) still
covers a pessimistic ₦50 transfer fee.

## Moat — what is hard to copy

1. **Closed-loop recovery.** We run payroll *and* advances, so repayment is automatic and certain. A
   standalone advance app can't match our price without taking credit risk.
2. **Double-entry ledger.** Every naira is a balanced, append-only entry — auditors and employers can
   prove where money went. Most competitors keep mutable balances.
3. **Data that compounds.** Dependency scoring, payday prediction and bill-timing improve with every
   payroll run. A new entrant starts blind.
4. **Switching cost.** Payroll history, consent records, verified bank details and the employer
   funding pool live here. Leaving means re-onboarding every worker.
5. **Worker-protective design** (protected payday, guaranteed emergency floor, aggregate-only data for
   employers) — hard to bolt on later and a trust advantage with employees.

*Not verified:* competitor prices. No competitor claim is made here; check their public rate cards
before any comparison goes into marketing.

## What is not built (deliberately)

- **Ledger posting and collection of the fee.** The statement is derived from payroll data. Turning
  it into an invoice, posting to a revenue account and debiting the funding account is a money path
  and needs sign-off first.
- **Statutory remittance add-on** (PAYE / pension / NHF / NSITF filing). Strongest next moat feature:
  sticky, regulated, and nobody wants to do it by hand. Price it flat per employee per month.
- **Enterprise custom tiers.** `PricingTier` supports it; there is no per-org override table yet.

## Which month does a charge land in?

- **Payroll fees** are counted by when each payout *settled* (`settled_at`), in Africa/Lagos time.
- **Advance facilitation fees** are counted by when the advance was *created* (`created_at`).
- So an advance created on the 31st but paid out on the 1st counts in the earlier month, while a payroll payout that settles on the 1st counts in the new month.

## Who can see billing?

Every employer login (admin, viewer, compliance) can read the rate card, statement and quotes. This is deliberate: a viewer "can look, not change", and billing is read-only. Nothing here can move money.
