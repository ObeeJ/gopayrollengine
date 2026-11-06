package services

import (
	"testing"
	"time"
)

func TestMonthBounds(t *testing.T) {
	// 23:30 UTC on 31 Oct is already 00:30 on 1 Nov in Lagos: the bill month is November.
	label, start, end, err := MonthBounds("", time.Date(2026, 10, 31, 23, 30, 0, 0, time.UTC))
	if err != nil || label != "2026-11" {
		t.Fatalf("got %q err=%v, want 2026-11", label, err)
	}
	if got := end.Sub(start); got != 30*24*time.Hour {
		t.Fatalf("November should be 30 days, got %v", got)
	}
	if start.UTC().Hour() != 23 { // Lagos midnight == 23:00 UTC the day before
		t.Fatalf("month should start at Lagos midnight, got %v UTC", start.UTC())
	}

	label, _, _, err = MonthBounds("", time.Date(2026, 10, 31, 22, 59, 0, 0, time.UTC))
	if err != nil || label != "2026-10" {
		t.Fatalf("one minute earlier is still October, got %q", label)
	}
}

func TestMonthBoundsExplicitMonth(t *testing.T) {
	label, start, end, err := MonthBounds("2026-02", time.Now())
	if err != nil || label != "2026-02" || end.Sub(start) != 28*24*time.Hour {
		t.Fatalf("Feb 2026 should be 28 days: %q %v err=%v", label, end.Sub(start), err)
	}
	if _, _, _, err = MonthBounds("2028-02", time.Now()); err != nil {
		t.Fatalf("leap February should parse: %v", err)
	}
}

func TestMonthBoundsRejectsJunk(t *testing.T) {
	for _, bad := range []string{"2026-13", "2026-1", "November", "2026/11", " 2026-11", "2026-11-01", "../etc"} {
		if _, _, _, err := MonthBounds(bad, time.Now()); err == nil {
			t.Errorf("%q should be rejected", bad)
		}
	}
}

func TestNewBillingServiceDefaultsAndOverride(t *testing.T) {
	t.Setenv("PROVIDER_TRANSFER_FEE_KOBO", "")
	if got := NewBillingService().ProviderTransferFee; got != 2500 {
		t.Fatalf("default transfer fee = %d, want 2500 (₦25)", got)
	}
	t.Setenv("PROVIDER_TRANSFER_FEE_KOBO", "5000")
	if got := NewBillingService().ProviderTransferFee; got != 5000 {
		t.Fatalf("override ignored: %d", got)
	}
	t.Setenv("PROVIDER_TRANSFER_FEE_KOBO", "-1")
	if got := NewBillingService().ProviderTransferFee; got != 2500 {
		t.Fatalf("negative override must fall back to default, got %d", got)
	}
	if err := ValidateTiers(NewBillingService().Tiers); err != nil {
		t.Fatalf("default service tiers invalid: %v", err)
	}
}
