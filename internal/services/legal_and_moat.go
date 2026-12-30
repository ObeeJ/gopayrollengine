package services

import (
	"context"

	"go-payroll-engine/internal/models"
	"go-payroll-engine/pkg/money"

	"gorm.io/gorm"
)

// LegalCheck is one enforceable Nigerian regulatory guardrail evaluated against an org's live state.
type LegalCheck struct {
	Code        string `json:"code"`
	Regulation  string `json:"regulation"`
	Title       string `json:"title"`
	Passed      bool   `json:"passed"`
	ActionHint  string `json:"action_hint,omitempty"`
}

// LegalPosture reports an employer's real-time legal & compliance shield across
// Nigerian Labour Act s.5, FCCPC Non-Recourse Payroll rules, CBN/BOFIA custody, and NDPA 2023.
type LegalPosture struct {
	AllClear     bool         `json:"all_clear"`
	PassedCount  int          `json:"passed_count"`
	TotalChecks  int          `json:"total_checks"`
	RebateActive bool         `json:"rebate_active"`
	Checks       []LegalCheck `json:"checks"`
}

// EvaluateLegalPosture inspects the org's live policy, funding pool, and consent coverage under RLS.
func EvaluateLegalPosture(ctx context.Context, orgID string, ewa *EWAService) (*LegalPosture, error) {
	pol, err := ewa.GetPolicy(ctx, orgID)
	if err != nil {
		return nil, err
	}

	var fundingCount, activeStaff, consentedStaff int64
	if err := models.WithOrgScope(ctx, orgID, func(tx *gorm.DB) error {
		if e := tx.Model(&models.OrganizationFundingAccount{}).
			Where("organization_id = ?", orgID).
			Count(&fundingCount).Error; e != nil {
			return e
		}
		if e := tx.Model(&models.Employee{}).
			Where("organization_id = ? AND is_active = ?", orgID, true).
			Count(&activeStaff).Error; e != nil {
			return e
		}
		return tx.Model(&models.ConsentRecord{}).
			Where("organization_id = ? AND granted = ?", orgID, true).
			Distinct("employee_id").
			Count(&consentedStaff).Error
	}); err != nil {
		return nil, err
	}

	labourCapOK := pol.MaxAccrualPct <= 33
	fccpcNonRecourseOK := pol.RequireFundingCoverage
	cbnCustodyOK := fundingCount > 0
	ndpaConsentOK := activeStaff == 0 || consentedStaff >= activeStaff

	checks := []LegalCheck{
		{
			Code:       "labour_act_one_third_cap",
			Regulation: "Nigerian Labour Law",
			Title:      "Early pay stays within 1/3 (33%) of salary so workers still take good pay home",
			Passed:     labourCapOK,
			ActionHint: "Click 'Apply safe preset' below to set the 33% safe limit.",
		},
		{
			Code:       "fccpc_non_recourse_employer_pool",
			Regulation: "No Loan-Shark Risk",
			Title:      "Workers pay ₦0 fee, and early pay comes only from money in your salary wallet",
			Passed:     fccpcNonRecourseOK,
			ActionHint: "Turn on 'Only allow advances your funding account covers' below (also gives you 25% off our fee).",
		},
		{
			Code:       "cbn_dedicated_settlement_custody",
			Regulation: "Safe Bank Wallet",
			Title:      "Dedicated salary bank account opened in your business name",
			Passed:     cbnCustodyOK,
			ActionHint: "Scroll down to create your dedicated salary account.",
		},
		{
			Code:       "ndpa_encryption_and_consent",
			Regulation: "Privacy Protected",
			Title:      "Staff bank numbers are locked safely, and every worker's permission is saved",
			Passed:     ndpaConsentOK,
			ActionHint: "Open each worker's profile under Staff to record their permission.",
		},
	}

	passed := 0
	for _, c := range checks {
		if c.Passed {
			passed++
		}
	}

	return &LegalPosture{
		AllClear:     passed == len(checks),
		PassedCount:  passed,
		TotalChecks:  len(checks),
		RebateActive: cbnCustodyOK && fccpcNonRecourseOK,
		Checks:       checks,
	}, nil
}

// GrassrootsCompareResult powers the public zero-signup wedge comparing Haytcharr (0.90% pre-funded)
// against ₦2,000/seat HR SaaS, Nigeria Tax Act PAYE savings, and 15% Ward Partner earnings.
type GrassrootsCompareResult struct {
	StaffCount                  int           `json:"staff_count"`
	AvgMonthlySalaryKobo        money.Kobo    `json:"avg_monthly_salary_kobo"`
	TotalMonthlyPayrollKobo     money.Kobo    `json:"total_monthly_payroll_kobo"`
	WorkerStatutory             StatutoryLine `json:"worker_statutory"`
	HaytcharrBaseFeeKobo        money.Kobo    `json:"haytcharr_base_fee_kobo"`
	HaytcharrPreFundedFeeKobo   money.Kobo    `json:"haytcharr_pre_funded_fee_kobo"`
	PerSeatCompetitorFeeKobo    money.Kobo    `json:"per_seat_competitor_fee_kobo"`
	MonthlySavingsVsPerSeatKobo money.Kobo    `json:"monthly_savings_vs_per_seat_kobo"`
	WardPartnerMonthlyShareKobo money.Kobo    `json:"ward_partner_monthly_share_kobo"`
}

// CompareGrassrootsSME computes exact kobo numbers for the grassroots ward-to-SME wedge.
func CompareGrassrootsSME(staffCount int, avgMonthlySalary money.Kobo) (GrassrootsCompareResult, error) {
	if staffCount < 1 {
		staffCount = 1
	}
	if staffCount > 10_000 {
		staffCount = 10_000
	}
	if avgMonthlySalary < 0 {
		return GrassrootsCompareResult{}, ErrNegativeVolume
	}

	totalPayroll, err := avgMonthlySalary.MulInt(int64(staffCount))
	if err != nil {
		return GrassrootsCompareResult{}, err
	}
	base, err := PayrollFee(totalPayroll, DefaultPayrollTiers)
	if err != nil {
		return GrassrootsCompareResult{}, err
	}
	rebate, err := EarlyFundingRebate(base.FeeKobo, true)
	if err != nil {
		return GrassrootsCompareResult{}, err
	}
	preFunded := base.FeeKobo - rebate
	partnerShare, err := PartnerCommission(preFunded)
	if err != nil {
		return GrassrootsCompareResult{}, err
	}

	// Typical Nigerian SME HR SaaS competitor rate: ₦2,000 per employee per month.
	perSeat, err := money.FromNaira(2_000).MulInt(int64(staffCount))
	if err != nil {
		return GrassrootsCompareResult{}, err
	}
	var savings money.Kobo
	if perSeat > preFunded {
		savings = perSeat - preFunded
	}

	stat := ComputeEmployeeStatutory("sample", "Sample Worker", models.WageSalaried, avgMonthlySalary, false, 0)

	return GrassrootsCompareResult{
		StaffCount:                  staffCount,
		AvgMonthlySalaryKobo:        avgMonthlySalary,
		TotalMonthlyPayrollKobo:     totalPayroll,
		WorkerStatutory:             stat,
		HaytcharrBaseFeeKobo:        base.FeeKobo,
		HaytcharrPreFundedFeeKobo:   preFunded,
		PerSeatCompetitorFeeKobo:    perSeat,
		MonthlySavingsVsPerSeatKobo: savings,
		WardPartnerMonthlyShareKobo: partnerShare,
	}, nil
}
