package services

import (
	"errors"
	"fmt"

	"go-payroll-engine/pkg/money"
)

// Pricing — how Prometheus earns revenue. See docs/PRICING.md for the reasoning
// (unit economics, competitor position, moat). This file is only the maths.
//
// Two lines, both billed to the EMPLOYER and never to a worker:
//
//  1. Payroll fee — a marginal (tax-bracket style) percentage of salary actually
//     disbursed in a calendar month. Each slice of volume is charged at its own
//     rate, so growing past a threshold never makes the whole bill jump.
//     Provider transfer charges are absorbed by us and are NOT added on top.
//  2. Advance facilitation fee — a flat percentage of earned-wage advances
//     funded in the month. Charged to the employer as a benefit cost; the worker
//     pays nothing (CLAUDE.md: no worker fee, no recourse beyond payroll
//     deduction). Needs legal sign-off before it is switched on for real money.
//
// Everything here is integer kobo + basis points (1 bp = 0.01%). No floats.

// PricingTier is one band of monthly volume. UpToKobo == 0 means "no ceiling".
type PricingTier struct {
	FromKobo money.Kobo `json:"from_kobo"`
	UpToKobo money.Kobo `json:"up_to_kobo"` // 0 = unlimited
	RateBps  int64      `json:"rate_bps"`   // 350 = 3.50%
}

// DefaultPayrollTiers: SME-competitive marginal brackets — ₦0–5M at 1.20%,
// ₦5–20M at 0.95%, above ₦20M at 0.75%. Combined with the 25% Early-Funding
// Rebate (effective 0.90% → 0.56%), this undercuts per-seat SaaS and ~1%
// wallet competitors while compounding revenue across volume, EWA facilitation,
// and partner-bank treasury float.
var DefaultPayrollTiers = []PricingTier{
	{FromKobo: money.FromNaira(0), UpToKobo: money.FromNaira(5_000_000), RateBps: 120},
	{FromKobo: money.FromNaira(5_000_000), UpToKobo: money.FromNaira(20_000_000), RateBps: 95},
	{FromKobo: money.FromNaira(20_000_000), UpToKobo: 0, RateBps: 75},
}

// AdvanceFacilitationBps is 1.00% of advance volume — deliberately well under
// what a payday lender charges a worker, and it carries no credit risk for us
// because every advance is netted out of the same payroll we run.
const AdvanceFacilitationBps int64 = 100

// EarlyFundingRebateBps is 25.00% off the monthly payroll fee when an employer
// maintains an active dedicated funding pool with RequireFundingCoverage enabled
// (sharing partner-bank treasury float yield with the business owner).
const EarlyFundingRebateBps int64 = 2500

// PartnerCommissionBps is 15.00% recurring revenue share paid to grassroots
// ward agents, local bookkeepers, or HR partners who onboard and support SMEs.
const PartnerCommissionBps int64 = 1500

const bpsDenominator int64 = 10_000

var (
	ErrNegativeVolume = errors.New("pricing: volume cannot be negative")
	ErrInvalidTiers   = errors.New("pricing: tiers must start at 0, be contiguous and ascending, with only the last unbounded")
)

// FeeLine is one tier's contribution to a bill.
type FeeLine struct {
	FromKobo   money.Kobo `json:"from_kobo"`
	UpToKobo   money.Kobo `json:"up_to_kobo"`
	RateBps    int64      `json:"rate_bps"`
	AmountKobo money.Kobo `json:"amount_kobo"` // volume that fell in this tier
	FeeKobo    money.Kobo `json:"fee_kobo"`
}

// FeeBreakdown is a full, explainable bill: every line adds up to the total.
type FeeBreakdown struct {
	VolumeKobo  money.Kobo `json:"volume_kobo"`
	Lines       []FeeLine  `json:"lines"`
	FeeKobo     money.Kobo `json:"fee_kobo"`
	EffectiveBp int64      `json:"effective_bps"` // fee ÷ volume, in bps, rounded
}

// ValidateTiers rejects a schedule that could double-charge or skip volume.
func ValidateTiers(tiers []PricingTier) error {
	if len(tiers) == 0 || tiers[0].FromKobo != 0 {
		return ErrInvalidTiers
	}
	for i, t := range tiers {
		if t.RateBps < 0 || t.RateBps > bpsDenominator {
			return fmt.Errorf("%w: tier %d rate %d bps is out of range", ErrInvalidTiers, i, t.RateBps)
		}
		last := i == len(tiers)-1
		switch {
		case last && t.UpToKobo != 0:
			return fmt.Errorf("%w: the last tier must have no ceiling", ErrInvalidTiers)
		case !last && t.UpToKobo <= t.FromKobo:
			return fmt.Errorf("%w: tier %d ceiling must exceed its floor", ErrInvalidTiers, i)
		case !last && tiers[i+1].FromKobo != t.UpToKobo:
			return fmt.Errorf("%w: gap or overlap after tier %d", ErrInvalidTiers, i)
		}
	}
	return nil
}

// PayrollFee prices a month's total disbursed volume against the tiers.
func PayrollFee(volume money.Kobo, tiers []PricingTier) (FeeBreakdown, error) {
	if volume < 0 {
		return FeeBreakdown{}, ErrNegativeVolume
	}
	if err := ValidateTiers(tiers); err != nil {
		return FeeBreakdown{}, err
	}
	out := FeeBreakdown{VolumeKobo: volume, Lines: make([]FeeLine, 0, len(tiers))}
	var fees []money.Kobo
	for _, t := range tiers {
		if volume <= t.FromKobo {
			break
		}
		top := volume
		if t.UpToKobo != 0 && t.UpToKobo < top {
			top = t.UpToKobo
		}
		slice := top - t.FromKobo
		fee, err := slice.Percent(t.RateBps, bpsDenominator)
		if err != nil {
			return FeeBreakdown{}, err
		}
		out.Lines = append(out.Lines, FeeLine{FromKobo: t.FromKobo, UpToKobo: t.UpToKobo, RateBps: t.RateBps, AmountKobo: slice, FeeKobo: fee})
		fees = append(fees, fee)
	}
	total, err := money.Sum(fees)
	if err != nil {
		return FeeBreakdown{}, err
	}
	out.FeeKobo = total
	if volume > 0 {
		eff, err := total.Percent(bpsDenominator, int64(volume))
		if err != nil {
			return FeeBreakdown{}, err
		}
		out.EffectiveBp = int64(eff)
	}
	return out, nil
}

// IncrementalPayrollFee is what ONE more payroll of `add` costs when `prior`
// has already been disbursed this month: fee(prior+add) − fee(prior). Because
// the tiers are marginal, the monthly total is identical whether volume goes
// out as one payroll or ten — there is nothing to game by splitting a run.
func IncrementalPayrollFee(prior, add money.Kobo, tiers []PricingTier) (money.Kobo, error) {
	if add < 0 {
		return 0, ErrNegativeVolume
	}
	before, err := PayrollFee(prior, tiers)
	if err != nil {
		return 0, err
	}
	sum, err := prior.Add(add)
	if err != nil {
		return 0, err
	}
	after, err := PayrollFee(sum, tiers)
	if err != nil {
		return 0, err
	}
	return after.FeeKobo - before.FeeKobo, nil
}

// AdvanceFee prices advance volume funded in the month.
func AdvanceFee(volume money.Kobo) (money.Kobo, error) {
	if volume < 0 {
		return 0, ErrNegativeVolume
	}
	return volume.Percent(AdvanceFacilitationBps, bpsDenominator)
}

// EarlyFundingRebate returns the 25% payroll-fee credit earned when an employer
// maintains an active pre-funded settlement pool with coverage guardrails on.
func EarlyFundingRebate(payrollFee money.Kobo, eligible bool) (money.Kobo, error) {
	if payrollFee < 0 {
		return 0, ErrNegativeVolume
	}
	if !eligible || payrollFee == 0 {
		return 0, nil
	}
	return payrollFee.Percent(EarlyFundingRebateBps, bpsDenominator)
}

// PartnerCommission returns the 15% recurring share earned by a local accountant,
// HR consultant, or grassroots ward partner on the net platform fee.
func PartnerCommission(netPlatformFee money.Kobo) (money.Kobo, error) {
	if netPlatformFee < 0 {
		return 0, ErrNegativeVolume
	}
	return netPlatformFee.Percent(PartnerCommissionBps, bpsDenominator)
}

// NextTier reports where the next, cheaper band starts and its rate, so the UI
// can say "₦X more this month drops the rate to Y%". ok is false in the top band.
func NextTier(volume money.Kobo, tiers []PricingTier) (startsAt money.Kobo, rateBps int64, ok bool) {
	for i, t := range tiers {
		if t.UpToKobo != 0 && volume < t.UpToKobo && i+1 < len(tiers) {
			return t.UpToKobo, tiers[i+1].RateBps, true
		}
	}
	return 0, 0, false
}
