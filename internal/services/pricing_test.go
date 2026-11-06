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
		{"₦1M is all in the 3.5% band", naira(1_000_000), naira(35_000)},
		{"exactly ₦5M", naira(5_000_000), naira(175_000)},
		{"one kobo over ₦5M uses the 3% band for that kobo", naira(5_000_000) + 1, naira(175_000) + 0}, // 1 kobo × 3% rounds to 0
		{"₦7.5M = 175k + 2.5M×3%", naira(7_500_000), naira(175_000 + 75_000)},
		{"exactly ₦10M", naira(10_000_000), naira(175_000 + 150_000)},
		{"₦25M = 325k + 15M×2.5%", naira(25_000_000), naira(325_000 + 375_000)},
		{"₦100M", naira(100_000_000), naira(325_000 + 90_000_000*25/1000)},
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
	if !ok || at != naira(5_000_000) || rate != 300 {
		t.Fatalf("got %d %d %v", at, rate, ok)
	}
	at, rate, ok = NextTier(naira(7_000_000), DefaultPayrollTiers)
	if !ok || at != naira(10_000_000) || rate != 250 {
		t.Fatalf("got %d %d %v", at, rate, ok)
	}
	if _, _, ok = NextTier(naira(10_000_000), DefaultPayrollTiers); ok {
		t.Fatal("top band has no next tier")
	}
}

// Unit-economics guard: even the cheapest band must stay far above our own
// absorbed cost per payout, or "we absorb transfer fees" would lose money.
func TestCheapestBandStillCoversAbsorbedTransferCost(t *testing.T) {
	const providerFee = money.Kobo(5000) // ₦50: a deliberately pessimistic per-transfer charge
	smallestSalary := naira(30_000)      // roughly the national minimum wage
	fee, _ := smallestSalary.Percent(250, bpsDenominator)
	if fee <= providerFee {
		t.Fatalf("2.5%% of a ₦30k salary (%d kobo) does not cover a ₦50 transfer fee", fee)
	}
}
