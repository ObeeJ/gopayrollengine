package services

import (
	"testing"

	"go-payroll-engine/internal/models"
	"go-payroll-engine/pkg/money"
)

func TestComputeEmployeeStatutory_GrassrootsMinimumWageIsTaxExempt(t *testing.T) {
	// ₦70,000/month = ₦840,000/year gross. After 8% pension (₦67,200/yr),
	// chargeable income is ₦772,800/year <= ₦800,000 threshold → ₦0 PAYE!
	line := ComputeEmployeeStatutory("e1", "Musa Ibrahim", models.WageSalaried, money.FromNaira(70_000), false, 0)
	if !line.TaxExemptUnder800k {
		t.Fatalf("expected tax-exempt under ₦800k chargeable, got chargeable=%d", line.AnnualChargeableKobo)
	}
	if line.MonthlyPAYEKobo != 0 {
		t.Fatalf("expected ₦0 PAYE, got %d", line.MonthlyPAYEKobo)
	}
	if line.EmployeePensionKobo != money.FromNaira(5_600) {
		t.Fatalf("employee pension = %d, want ₦5,600", line.EmployeePensionKobo)
	}
	if line.EmployerPensionKobo != money.FromNaira(7_000) {
		t.Fatalf("employer pension = %d, want ₦7,000", line.EmployerPensionKobo)
	}
}

func TestComputeEmployeeStatutory_MidAndHighIncomeWithRentReliefCap(t *testing.T) {
	// ₦500,000/month = ₦6,000,000/year gross.
	// 8% pension = ₦480,000/year. Annual rent ₦3,000,000 → 20% = ₦600k, capped at ₦500,000!
	// Chargeable = 6,000,000 - 480,000 - 500,000 = ₦5,020,000.
	// Annual PAYE:
	//   First 800k @ 0%   = 0
	//   Next 2,200k @ 15% = 330,000
	//   Next 2,020k @ 18% = 363,600
	//   Total annual PAYE = ₦693,600 → Monthly PAYE = ₦57,800.
	line := ComputeEmployeeStatutory(
		"e2", "Ngozi Eze", models.WageSalaried,
		money.FromNaira(500_000), false, money.FromNaira(3_000_000),
	)
	if line.TaxExemptUnder800k {
		t.Fatal("should not be tax exempt")
	}
	if line.MonthlyPAYEKobo != money.FromNaira(57_800) {
		t.Fatalf("monthly PAYE = %d, want %d (₦57,800)", line.MonthlyPAYEKobo, money.FromNaira(57_800))
	}
	// Labour Act 1/3 cap: 33.33% of ₦500,000 = ₦166,650.
	if line.LabourActSafeEWACapKobo != money.FromNaira(166_650) {
		t.Fatalf("labour act cap = %d, want %d", line.LabourActSafeEWACapKobo, money.FromNaira(166_650))
	}
}
