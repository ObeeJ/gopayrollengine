package services

import (
	"context"

	"go-payroll-engine/internal/models"
	"go-payroll-engine/pkg/money"

	"gorm.io/gorm"
)

// Nigeria Tax Act (2025/2026) progressive annual PAYE bands in integer kobo:
//   - First ₦800,000:                     0%
//   - Next ₦2,200,000 (up to ₦3,000,000): 15% (1500 bps)
//   - Next ₦9,000,000 (up to ₦12,000,000): 18% (1800 bps)
//   - Next ₦13,000,000 (up to ₦25,000,000): 21% (2100 bps)
//   - Next ₦25,000,000 (up to ₦50,000,000): 23% (2300 bps)
//   - Above ₦50,000,000:                   25% (2500 bps)
var NigeriaTaxActAnnualBands = []PricingTier{
	{FromKobo: money.FromNaira(0), UpToKobo: money.FromNaira(800_000), RateBps: 0},
	{FromKobo: money.FromNaira(800_000), UpToKobo: money.FromNaira(3_000_000), RateBps: 1500},
	{FromKobo: money.FromNaira(3_000_000), UpToKobo: money.FromNaira(12_000_000), RateBps: 1800},
	{FromKobo: money.FromNaira(12_000_000), UpToKobo: money.FromNaira(25_000_000), RateBps: 2100},
	{FromKobo: money.FromNaira(25_000_000), UpToKobo: money.FromNaira(50_000_000), RateBps: 2300},
	{FromKobo: money.FromNaira(50_000_000), UpToKobo: 0, RateBps: 2500},
}

const (
	EmployeePensionBps      int64 = 800  // 8.00% employee contribution (PRA)
	EmployerPensionBps      int64 = 1000 // 10.00% employer contribution (PRA)
	NHFContributionBps      int64 = 250  // 2.50% National Housing Fund
	RentReliefBps           int64 = 2000 // 20% of annual rent paid
	MaxAnnualRentReliefKobo       = money.Kobo(500_000 * 100)
	// LabourActSafeDeductionBps is 33.33% (1/3 of monthly wages) under Nigerian Labour Act s.5.
	LabourActSafeDeductionBps int64 = 3333
	// StandardHourlyMonthlyBaselineHours estimates monthly statutory schedule for hourly staff (40h × 4w).
	StandardHourlyMonthlyBaselineHours int64 = 160
)

// StatutoryLine is one employee's monthly statutory tax, pension, NHF, and Labour Act guardrail breakdown.
type StatutoryLine struct {
	EmployeeID               string          `json:"employee_id"`
	EmployeeName             string          `json:"employee_name"`
	WageType                 models.WageType `json:"wage_type"`
	MonthlyGrossKobo         money.Kobo      `json:"monthly_gross_kobo"`
	EmployeePensionKobo      money.Kobo      `json:"employee_pension_kobo"`
	EmployerPensionKobo      money.Kobo      `json:"employer_pension_kobo"`
	NHFKobo                  money.Kobo      `json:"nhf_kobo"`
	MonthlyRentReliefKobo    money.Kobo      `json:"monthly_rent_relief_kobo"`
	AnnualChargeableKobo     money.Kobo      `json:"annual_chargeable_kobo"`
	MonthlyPAYEKobo          money.Kobo      `json:"monthly_paye_kobo"`
	NetAfterStatutoryKobo    money.Kobo      `json:"net_after_statutory_kobo"`
	TaxExemptUnder800k       bool            `json:"tax_exempt_under_800k"`
	LabourActSafeEWACapKobo  money.Kobo      `json:"labour_act_safe_ewa_cap_kobo"`
}

// StatutorySchedule summarizes the entire organization's monthly statutory obligations for remittance & CSV export.
type StatutorySchedule struct {
	LawBasis                   string          `json:"law_basis"`
	IncludeNHF                 bool            `json:"include_nhf"`
	ActiveEmployees            int             `json:"active_employees"`
	TaxExemptEmployees         int             `json:"tax_exempt_employees"`
	TotalMonthlyGrossKobo      money.Kobo      `json:"total_monthly_gross_kobo"`
	TotalEmployeePensionKobo   money.Kobo      `json:"total_employee_pension_kobo"`
	TotalEmployerPensionKobo   money.Kobo      `json:"total_employer_pension_kobo"`
	TotalNHFKobo               money.Kobo      `json:"total_nhf_kobo"`
	TotalMonthlyPAYEKobo       money.Kobo      `json:"total_monthly_paye_kobo"`
	TotalEmployerRemittanceKobo money.Kobo     `json:"total_employer_remittance_kobo"`
	Lines                      []StatutoryLine `json:"lines"`
}

// ComputeEmployeeStatutory calculates one worker's Nigeria Tax Act PAYE, Pension, NHF, and Labour Act 1/3 cap in integer kobo.
func ComputeEmployeeStatutory(
	empID, name string,
	wageType models.WageType,
	monthlyGross money.Kobo,
	includeNHF bool,
	annualRentPaid money.Kobo,
) StatutoryLine {
	if monthlyGross <= 0 {
		return StatutoryLine{EmployeeID: empID, EmployeeName: name, WageType: wageType, TaxExemptUnder800k: true}
	}

	empPension, _ := monthlyGross.Percent(EmployeePensionBps, bpsDenominator)
	erPension, _ := monthlyGross.Percent(EmployerPensionBps, bpsDenominator)
	var nhf money.Kobo
	if includeNHF {
		nhf, _ = monthlyGross.Percent(NHFContributionBps, bpsDenominator)
	}

	annualGross, _ := monthlyGross.MulInt(12)
	annualEmpPension, _ := empPension.MulInt(12)
	annualNHF, _ := nhf.MulInt(12)

	var annualRentRelief money.Kobo
	if annualRentPaid > 0 {
		annualRentRelief, _ = annualRentPaid.Percent(RentReliefBps, bpsDenominator)
		if annualRentRelief > MaxAnnualRentReliefKobo {
			annualRentRelief = MaxAnnualRentReliefKobo
		}
	}

	annualChargeable := annualGross - annualEmpPension - annualNHF - annualRentRelief
	if annualChargeable < 0 {
		annualChargeable = 0
	}

	taxExempt := annualChargeable <= money.FromNaira(800_000)
	taxBreakdown, _ := PayrollFee(annualChargeable, NigeriaTaxActAnnualBands)
	monthlyPAYE := money.Kobo(int64(taxBreakdown.FeeKobo) / 12)

	netPay := monthlyGross - empPension - nhf - monthlyPAYE
	if netPay < 0 {
		netPay = 0
	}
	safeEWACap, _ := monthlyGross.Percent(LabourActSafeDeductionBps, bpsDenominator)

	return StatutoryLine{
		EmployeeID:              empID,
		EmployeeName:            name,
		WageType:                wageType,
		MonthlyGrossKobo:        monthlyGross,
		EmployeePensionKobo:     empPension,
		EmployerPensionKobo:     erPension,
		NHFKobo:                 nhf,
		MonthlyRentReliefKobo:   money.Kobo(int64(annualRentRelief) / 12),
		AnnualChargeableKobo:    annualChargeable,
		MonthlyPAYEKobo:         monthlyPAYE,
		NetAfterStatutoryKobo:   netPay,
		TaxExemptUnder800k:      taxExempt,
		LabourActSafeEWACapKobo: safeEWACap,
	}
}

// GetStatutorySchedule computes the organization's live PAYE, Pension, and NHF remittance schedule under RLS.
func (s *PayrollService) GetStatutorySchedule(ctx context.Context, orgID string, includeNHF bool) (*StatutorySchedule, error) {
	var employees []models.Employee
	if err := models.WithOrgScope(ctx, orgID, func(tx *gorm.DB) error {
		var err error
		employees, err = s.employeeRepo.WithTx(tx).FindAllActive(orgID)
		return err
	}); err != nil {
		return nil, err
	}

	sched := &StatutorySchedule{
		LawBasis:        "Nigeria Tax Act (0% up to ₦800k/yr chargeable) + PRA Pension (8%/10%) + Labour Act s.5 (1/3 deduction guardrail)",
		IncludeNHF:      includeNHF,
		ActiveEmployees: len(employees),
		Lines:           make([]StatutoryLine, 0, len(employees)),
	}

	for _, emp := range employees {
		gross := emp.Salary
		if emp.IsHourly() {
			gross, _ = emp.HourlyRateKobo.MulInt(StandardHourlyMonthlyBaselineHours)
		}
		line := ComputeEmployeeStatutory(emp.ID, emp.Name, emp.WageType, gross, includeNHF, 0)
		sched.Lines = append(sched.Lines, line)
		if line.TaxExemptUnder800k {
			sched.TaxExemptEmployees++
		}
		sched.TotalMonthlyGrossKobo += line.MonthlyGrossKobo
		sched.TotalEmployeePensionKobo += line.EmployeePensionKobo
		sched.TotalEmployerPensionKobo += line.EmployerPensionKobo
		sched.TotalNHFKobo += line.NHFKobo
		sched.TotalMonthlyPAYEKobo += line.MonthlyPAYEKobo
	}
	// Total statutory remittance the employer forwards to tax/pension/housing authorities.
	sched.TotalEmployerRemittanceKobo = sched.TotalMonthlyPAYEKobo +
		sched.TotalEmployeePensionKobo +
		sched.TotalEmployerPensionKobo +
		sched.TotalNHFKobo

	return sched, nil
}
