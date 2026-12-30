package services

import (
	"errors"
	"testing"

	"go-payroll-engine/pkg/money"
)

func naira(n int64) money.Kobo { return money.FromNaira(n) }

func TestPayrollFeeMarginalTiers(t *testing.T) {
	cases := []struct {
		name   string
		volume money.Kobo
		fee    money.Kobo
	}{
		{"zero", 0, 0},
		{"₦1M is all in the 1.20% band", naira(1_000_000), naira(12_000)},
		{"exactly ₦5M", naira(5_000_000), naira(60_000)},
		{"one kobo over ₦5M uses the 0.95% band for that kobo", naira(5_000_000) + 1, naira(60_000) + 0}, // 1 kobo × 0.95% rounds to 0
		{"₦10M = 60k + 5M×0.95%", naira(10_000_000), naira(60_000 + 47_500)},
		{"exactly ₦20M = 60k + 15M×0.95%", naira(20_000_000), naira(60_000 + 142_500)},
		{"₦30M = 202.5k + 10M×0.75%", naira(30_000_000), naira(202_500 + 75_000)},
		{"₦100M = 202.5k + 80M×0.75%", naira(100_000_000), naira(202_500 + 600_000)},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			got, err := PayrollFee(c.volume, DefaultPayrollTiers)
			if err != nil {
				t.Fatal(err)
			}
			if got.FeeKobo != c.fee {
				t.Fatalf("fee = %d, want %d", got.FeeKobo, c.fee)
			}
		})
	}
}

func TestEarlyFundingRebateAndPartnerCommission(t *testing.T) {
	// ₦5M payroll → ₦60,000 gross fee; 25% early-funding rebate = ₦15,000 → net ₦45,000 (0.90% effective!)
	rebate, err := EarlyFundingRebate(naira(60_000), true)
	if err != nil || rebate != naira(15_000) {
		t.Fatalf("rebate = %d (err %v), want ₦15,000", rebate, err)
	}
	none, err := EarlyFundingRebate(naira(60_000), false)
	if err != nil || none != 0 {
		t.Fatalf("ineligible rebate = %d (err %v), want 0", none, err)
	}
	// 15% partner commission on ₦45,000 net fee = ₦6,750 recurring monthly income for local accountant/agent.
	share, err := PartnerCommission(naira(45_000))
	if err != nil || share != naira(6_750) {
		t.Fatalf("partner share = %d (err %v), want ₦6,750", share, err)
	}
}

func TestPayrollFeeLinesAddUp(t *testing.T) {
	for _, v := range []money.Kobo{0, 1, naira(999), naira(5_000_000), naira(5_000_001), naira(9_999_999), naira(10_000_000), naira(123_456_789)} {
		b, err := PayrollFee(v, DefaultPayrollTiers)
		if err != nil {
			t.Fatal(err)
		}
		var vol, fee money.Kobo
		for _, l := range b.Lines {
			vol += l.AmountKobo
			fee += l.FeeKobo
		}
		if vol != v {
			t.Fatalf("v=%d: lines cover %d of volume", v, vol)
		}
		if fee != b.FeeKobo {
			t.Fatalf("v=%d: lines sum to %d, total says %d", v, fee, b.FeeKobo)
		}
	}
}

// The fee must never go DOWN as volume goes up, and the effective rate must
// never go UP — that is what "volume discount" promises a customer.
func TestPayrollFeeMonotonic(t *testing.T) {
	var prevFee money.Kobo
	var prevEff int64 = 1 << 62
	for v := money.Kobo(0); v <= naira(30_000_000); v += naira(250_000) {
		b, _ := PayrollFee(v, DefaultPayrollTiers)
		if b.FeeKobo < prevFee {
			t.Fatalf("fee fell from %d to %d at volume %d", prevFee, b.FeeKobo, v)
		}
		if v > 0 {
			if b.EffectiveBp > prevEff {
				t.Fatalf("effective rate rose to %d bps at volume %d", b.EffectiveBp, v)
			}
			prevEff = b.EffectiveBp
		}
		prevFee = b.FeeKobo
	}
}

// Splitting a month's payroll into several runs must not change the bill.
func TestIncrementalFeeSumsToMonthlyTotal(t *testing.T) {
	runs := []money.Kobo{naira(3_000_000), naira(2_500_000), naira(4_999_999), naira(6_000_001), naira(1)}
	var prior, billed money.Kobo
	for _, r := range runs {
		f, err := IncrementalPayrollFee(prior, r, DefaultPayrollTiers)
		if err != nil {
			t.Fatal(err)
		}
		billed += f
		prior += r
	}
	want, _ := PayrollFee(prior, DefaultPayrollTiers)
	if billed != want.FeeKobo {
		t.Fatalf("billed per-run %d != monthly %d", billed, want.FeeKobo)
	}
}

func TestAdvanceFee(t *testing.T) {
	got, err := AdvanceFee(naira(486_000))
	if err != nil || got != naira(4_860) {
		t.Fatalf("1%% of ₦486,000 = %d (err %v), want ₦4,860", got, err)
	}
}

func TestNegativeVolumeRejected(t *testing.T) {
	if _, err := PayrollFee(-1, DefaultPayrollTiers); !errors.Is(err, ErrNegativeVolume) {
		t.Fatalf("got %v", err)
	}
	if _, err := AdvanceFee(-1); !errors.Is(err, ErrNegativeVolume) {
		t.Fatalf("got %v", err)
	}
	if _, err := IncrementalPayrollFee(0, -5, DefaultPayrollTiers); !errors.Is(err, ErrNegativeVolume) {
		t.Fatalf("got %v", err)
	}
}

func TestValidateTiers(t *testing.T) {
	if err := ValidateTiers(DefaultPayrollTiers); err != nil {
		t.Fatalf("default tiers invalid: %v", err)
	}
	bad := map[string][]PricingTier{
		"empty":            {},
		"does not start 0": {{FromKobo: 1, UpToKobo: 0, RateBps: 100}},
		"gap":              {{0, 100, 100}, {200, 0, 100}},
		"overlap":          {{0, 100, 100}, {50, 0, 100}},
		"last has ceiling": {{0, 100, 100}},
		"rate over 100%":   {{0, 0, 10_001}},
		"negative rate":    {{0, 0, -1}},
		"ceiling<=floor":   {{0, 0, 100}, {0, 0, 100}},
	}
	for name, tiers := range bad {
		if err := ValidateTiers(tiers); !errors.Is(err, ErrInvalidTiers) {
			t.Errorf("%s: want ErrInvalidTiers, got %v", name, err)
		}
	}
}

func TestNextTier(t *testing.T) {
	at, rate, ok := NextTier(naira(4_000_000), DefaultPayrollTiers)
	if !ok || at != naira(5_000_000) || rate != 95 {
		t.Fatalf("got %d %d %v", at, rate, ok)
	}
	at, rate, ok = NextTier(naira(7_000_000), DefaultPayrollTiers)
	if !ok || at != naira(20_000_000) || rate != 75 {
		t.Fatalf("got %d %d %v", at, rate, ok)
	}
	if _, _, ok = NextTier(naira(20_000_000), DefaultPayrollTiers); ok {
		t.Fatal("top band has no next tier")
	}
}

// Unit-economics guard: even the cheapest band after the 25% early-funding rebate
// must stay well above our absorbed cost per payout.
func TestCheapestBandStillCoversAbsorbedTransferCost(t *testing.T) {
	const providerFee = money.Kobo(5000) // ₦50: a deliberately pessimistic per-transfer charge
	smallestSalary := naira(70_000)      // Nigerian national minimum wage
	fee, _ := smallestSalary.Percent(75, bpsDenominator)
	rebate, _ := EarlyFundingRebate(fee, true)
	net := fee - rebate
	if net <= providerFee {
		t.Fatalf("net fee (%d kobo) on a ₦70k salary does not cover a ₦50 transfer fee", net)
	}
}
