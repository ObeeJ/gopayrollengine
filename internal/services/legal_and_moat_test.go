package services

import (
	"testing"

	"go-payroll-engine/pkg/money"
)

func TestCompareGrassrootsSME_WardSchoolBeatsPerSeatBy68Percent(t *testing.T) {
	// 25 staff earning ₦70,000/month (₦1,750,000 total payroll):
	//   Base 1.20% = ₦21,000
	//   Pre-funded (-25% rebate) = ₦15,750 (0.90% effective)
	//   Per-seat competitor (25 × ₦2,000) = ₦50,000
	//   Monthly savings = ₦34,250!
	//   Ward partner 15% recurring share = ₦2,362.50/month per local school!
	res, err := CompareGrassrootsSME(25, money.FromNaira(70_000))
	if err != nil {
		t.Fatalf("unexpected err: %v", err)
	}
	if !res.WorkerStatutory.TaxExemptUnder800k || res.WorkerStatutory.MonthlyPAYEKobo != 0 {
		t.Fatalf("expected ₦70k worker to pay ₦0 PAYE under Nigeria Tax Act")
	}
	if res.HaytcharrPreFundedFeeKobo != money.FromNaira(15_750) {
		t.Fatalf("pre-funded fee = %d, want ₦15,750", res.HaytcharrPreFundedFeeKobo)
	}
	if res.MonthlySavingsVsPerSeatKobo != money.FromNaira(34_250) {
		t.Fatalf("savings = %d, want ₦34,250", res.MonthlySavingsVsPerSeatKobo)
	}
	if res.WardPartnerMonthlyShareKobo != money.Kobo(236_250) {
		t.Fatalf("partner share = %d, want 236250 kobo (₦2,362.50)", res.WardPartnerMonthlyShareKobo)
	}
}
