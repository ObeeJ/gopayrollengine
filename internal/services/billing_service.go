package services

import (
	"context"
	"errors"
	"os"
	"strconv"
	"time"

	"go-payroll-engine/internal/models"
	"go-payroll-engine/pkg/money"

	"gorm.io/gorm"
)

// BillingService turns an org's real payroll + advance activity into the bill
// described in pricing.go. It is READ-ONLY and derived: it writes nothing to
// the ledger. Posting the fee to a revenue account and collecting it is a
// separate, deliberate step (money path → needs sign-off), so a bug here can
// show a wrong number but can never move money.
type BillingService struct {
	Tiers []PricingTier
	// ProviderTransferFee is what the bank/processor charges us per payout. We
	// absorb it; it is shown to the employer only as "fees you did not pay".
	ProviderTransferFee money.Kobo
}

// NewBillingService reads PROVIDER_TRANSFER_FEE_KOBO (default ₦25).
func NewBillingService() *BillingService {
	fee := money.Kobo(2500)
	if v, err := strconv.ParseInt(os.Getenv("PROVIDER_TRANSFER_FEE_KOBO"), 10, 64); err == nil && v >= 0 {
		fee = money.Kobo(v)
	}
	return &BillingService{Tiers: DefaultPayrollTiers, ProviderTransferFee: fee}
}

// billingZone: months roll over at midnight in Lagos (UTC+1, no DST), not UTC.
var billingZone = time.FixedZone("WAT", 3600)

// ErrInvalidMonth is returned for a month that is not "YYYY-MM"; callers map it to a 400.
var ErrInvalidMonth = errors.New("month must look like 2026-11")

// MonthBounds returns [start, end) for a "YYYY-MM" month; "" means this month.
func MonthBounds(month string, now time.Time) (label string, start, end time.Time, err error) {
	t := now.In(billingZone)
	if month != "" {
		t, err = time.ParseInLocation("2006-01", month, billingZone)
		if err != nil {
			return "", time.Time{}, time.Time{}, ErrInvalidMonth
		}
	}
	start = time.Date(t.Year(), t.Month(), 1, 0, 0, 0, 0, billingZone)
	return start.Format("2006-01"), start, start.AddDate(0, 1, 0), nil
}

type PayrollBill struct {
	FeeBreakdown
	Payouts int `json:"payouts"`
}

type AdvanceBill struct {
	VolumeKobo money.Kobo `json:"volume_kobo"`
	RateBps    int64      `json:"rate_bps"`
	FeeKobo    money.Kobo `json:"fee_kobo"`
}

type NextTierHint struct {
	StartsAtKobo  money.Kobo `json:"starts_at_kobo"`
	RemainingKobo money.Kobo `json:"remaining_kobo"`
	RateBps       int64      `json:"rate_bps"`
}

type Statement struct {
	Month                         string        `json:"month"`
	Payroll                       PayrollBill   `json:"payroll"`
	Advances                      AdvanceBill   `json:"advances"`
	GrossFeeKobo                  money.Kobo    `json:"gross_fee_kobo"`
	EarlyFundingActive            bool          `json:"early_funding_active"`
	EarlyFundingRebateBps         int64         `json:"early_funding_rebate_bps"`
	EarlyFundingRebateKobo        money.Kobo    `json:"early_funding_rebate_kobo"`
	TotalFeeKobo                  money.Kobo    `json:"total_fee_kobo"`
	PartnerCommissionBps          int64         `json:"partner_commission_bps"`
	PartnerCommissionPreviewKobo  money.Kobo    `json:"partner_commission_preview_kobo"`
	TransferFeesAbsorbedKobo      money.Kobo    `json:"transfer_fees_absorbed_kobo"`
	NextTier                      *NextTierHint `json:"next_tier,omitempty"`
	Tiers                         []PricingTier `json:"tiers"`
	Notes                         []string      `json:"notes"`
}

// Statement computes the bill for one month, including Early-Funding Treasury Rebates
// for employers who maintain an active guarded funding pool.
func (s *BillingService) Statement(ctx context.Context, orgID, month string, now time.Time) (*Statement, error) {
	label, start, end, err := MonthBounds(month, now)
	if err != nil {
		return nil, err
	}
	var payoutVol, advVol int64
	var payouts, fundingCount int64
	var requireCoverage bool
	err = models.WithOrgScope(ctx, orgID, func(tx *gorm.DB) error {
		// Paid = the bank confirmed it (status completed), by settle time.
		if e := tx.Model(&models.PayrollItem{}).
			Where("organization_id = ? AND status = ? AND settled_at >= ? AND settled_at < ?",
				orgID, models.PayrollCompleted, start, end).
			Select("COALESCE(SUM(amount),0)").Scan(&payoutVol).Error; e != nil {
			return e
		}
		if e := tx.Model(&models.PayrollItem{}).
			Where("organization_id = ? AND status = ? AND settled_at >= ? AND settled_at < ?",
				orgID, models.PayrollCompleted, start, end).
			Count(&payouts).Error; e != nil {
			return e
		}
		if e := tx.Model(&models.OrganizationFundingAccount{}).
			Where("organization_id = ?", orgID).
			Count(&fundingCount).Error; e != nil {
			return e
		}
		var pol models.EWAPolicy
		if e := tx.First(&pol, "organization_id = ?", orgID).Error; e == nil {
			requireCoverage = pol.RequireFundingCoverage
		}
		// Advances that actually left the funding pool (not declined/cancelled).
		return tx.Model(&models.EWAAdvance{}).
			Where("organization_id = ? AND status IN ? AND created_at >= ? AND created_at < ?",
				orgID, []models.AdvanceStatus{models.AdvanceDisbursed, models.AdvanceSettled, models.AdvanceWrittenOff}, start, end).
			Select("COALESCE(SUM(amount_kobo),0)").Scan(&advVol).Error
	})
	if err != nil {
		return nil, err
	}

	pay, err := PayrollFee(money.Kobo(payoutVol), s.Tiers)
	if err != nil {
		return nil, err
	}
	advFee, err := AdvanceFee(money.Kobo(advVol))
	if err != nil {
		return nil, err
	}
	grossTotal, err := pay.FeeKobo.Add(advFee)
	if err != nil {
		return nil, err
	}
	rebateEligible := fundingCount > 0 && requireCoverage
	rebate, err := EarlyFundingRebate(pay.FeeKobo, rebateEligible)
	if err != nil {
		return nil, err
	}
	total := grossTotal - rebate
	partnerShare, err := PartnerCommission(total)
	if err != nil {
		return nil, err
	}
	absorbed, err := s.ProviderTransferFee.MulInt(payouts)
	if err != nil {
		return nil, err
	}

	st := &Statement{
		Month:                        label,
		Payroll:                      PayrollBill{FeeBreakdown: pay, Payouts: int(payouts)},
		Advances:                     AdvanceBill{VolumeKobo: money.Kobo(advVol), RateBps: AdvanceFacilitationBps, FeeKobo: advFee},
		GrossFeeKobo:                 grossTotal,
		EarlyFundingActive:           rebateEligible,
		EarlyFundingRebateBps:        EarlyFundingRebateBps,
		EarlyFundingRebateKobo:       rebate,
		TotalFeeKobo:                 total,
		PartnerCommissionBps:         PartnerCommissionBps,
		PartnerCommissionPreviewKobo: partnerShare,
		TransferFeesAbsorbedKobo:     absorbed,
		Tiers:                        s.Tiers,
		Notes: []string{
			"Bank transfer charges are absorbed by haytcharr and are never added to your bill.",
			"Workers pay ₦0 on every earned-wage advance. Pre-funding your pool unlocks a 25% payroll fee rebate.",
			"Referred by a local accountant, HR partner, or ward agent? 15% of our net fee goes back to them every month.",
		},
	}
	if at, rate, ok := NextTier(pay.VolumeKobo, s.Tiers); ok {
		st.NextTier = &NextTierHint{StartsAtKobo: at, RemainingKobo: at - pay.VolumeKobo, RateBps: rate}
	}
	return st, nil
}

// Quote prices one prospective payroll of `amount` given this month's volume
// so far — what the "Send payroll" confirmation shows before any money moves.
type Quote struct {
	AmountKobo      money.Kobo `json:"amount_kobo"`
	FeeKobo         money.Kobo `json:"fee_kobo"`
	MonthToDateKobo money.Kobo `json:"month_to_date_kobo"`
	TotalDebitKobo  money.Kobo `json:"total_debit_kobo"`
}

func (s *BillingService) Quote(ctx context.Context, orgID string, amount money.Kobo, now time.Time) (*Quote, error) {
	if amount < 0 {
		return nil, ErrNegativeVolume
	}
	st, err := s.Statement(ctx, orgID, "", now)
	if err != nil {
		return nil, err
	}
	fee, err := IncrementalPayrollFee(st.Payroll.VolumeKobo, amount, s.Tiers)
	if err != nil {
		return nil, err
	}
	total, err := amount.Add(fee)
	if err != nil {
		return nil, err
	}
	return &Quote{AmountKobo: amount, FeeKobo: fee, MonthToDateKobo: st.Payroll.VolumeKobo, TotalDebitKobo: total}, nil
}
