package services

import (
	"errors"
	"testing"

	"go-payroll-engine/internal/models"
	"go-payroll-engine/pkg/money"
)

func TestParseEmployeeCSV_ValidSalariedAndHourlyWithExcelQuirks(t *testing.T) {
	csvData := `name,email,phone,account_number,bank_code,bvn,wage_type,salary_naira,hourly_rate_naira
Adaeze Okafor,ada@clinic.ng,+2348012345678,123456789,58,22233344455,salaried,"₦250,000.50",
Tunde Bakare,tunde@clinic.ng,+2348098765432,0123456789,044,11122233344,hourly,,2500
`
	rows, rowErrs, err := ParseEmployeeCSV(csvData, money.NGN)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(rowErrs) != 0 {
		t.Fatalf("expected 0 row errors, got %+v", rowErrs)
	}
	if len(rows) != 2 {
		t.Fatalf("expected 2 rows, got %d", len(rows))
	}
	// Excel stripped leading 0 from 0123456789 and 058 — parser restores them.
	if rows[0].AccountNumber != "0123456789" || rows[0].BankCode != "058" {
		t.Fatalf("leading zero padding failed: acct=%q bank=%q", rows[0].AccountNumber, rows[0].BankCode)
	}
	if rows[0].Salary != money.Kobo(25_000_050) {
		t.Fatalf("salary kobo = %d, want 25000050", rows[0].Salary)
	}
	if rows[1].WageType != models.WageHourly || rows[1].HourlyRateKobo != money.FromNaira(2_500) {
		t.Fatalf("hourly row mismatch: %+v", rows[1])
	}
}

func TestParseEmployeeCSV_CollectsPerRowErrorsAndDuplicates(t *testing.T) {
	csvData := `name,email,phone,account_number,bank_code,bvn,wage_type,salary_naira
A,bad-email,080123,123,058,123,salaried,0
Chidi Obi,chidi@shop.ng,+2348011112222,0123456789,058,22233344455,salaried,120000
Dup Chidi,chidi@shop.ng,+2348011112222,0123456789,058,22233344456,salaried,120000
`
	_, rowErrs, err := ParseEmployeeCSV(csvData, money.NGN)
	if err != nil {
		t.Fatalf("unexpected fatal err: %v", err)
	}
	if len(rowErrs) < 6 {
		t.Fatalf("expected multiple validation + duplicate errors, got %+v", rowErrs)
	}
}

func TestParseEmployeeCSV_RejectsMissingColumnsAndEmpty(t *testing.T) {
	if _, _, err := ParseEmployeeCSV("   ", money.NGN); !errors.Is(err, ErrEmptyCSV) {
		t.Fatalf("got %v, want ErrEmptyCSV", err)
	}
	if _, _, err := ParseEmployeeCSV("name,email\nAda,a@b.com", money.NGN); !errors.Is(err, ErrMissingCSVColumns) {
		t.Fatalf("got %v, want ErrMissingCSVColumns", err)
	}
}
