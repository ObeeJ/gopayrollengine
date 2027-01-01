package services

import (
	"encoding/csv"
	"errors"
	"fmt"
	"io"
	"strconv"
	"strings"

	"go-payroll-engine/internal/models"
	"go-payroll-engine/internal/validate"
	"go-payroll-engine/pkg/money"
)

// MaxCSVImportRows bounds memory and transaction duration for a single batch upload.
const MaxCSVImportRows = 500

var (
	ErrEmptyCSV          = errors.New("csv import: file is empty")
	ErrTooManyCSVRows    = fmt.Errorf("csv import: maximum %d staff per upload", MaxCSVImportRows)
	ErrMissingCSVColumns = errors.New("csv import: required columns missing (need name, email, account_number, bank_code, and salary_naira or hourly_rate_naira)")
)

// ParsedCSVEmployee is one validated employee row ready for atomic DB insertion.
type ParsedCSVEmployee struct {
	Row            int             `json:"row"`
	Name           string          `json:"name"`
	Email          string          `json:"email"`
	Phone          string          `json:"phone"`
	AccountNumber  string          `json:"account_number"`
	BankCode       string          `json:"bank_code"`
	BVN            string          `json:"bvn"`
	WageType       models.WageType `json:"wage_type"`
	Salary         money.Kobo      `json:"salary"`
	HourlyRateKobo money.Kobo      `json:"hourly_rate_kobo"`
}

// CSVRowError pinpoints the exact spreadsheet row and column that failed validation.
type CSVRowError struct {
	Row     int    `json:"row"`
	Name    string `json:"name,omitempty"`
	Field   string `json:"field"`
	Message string `json:"message"`
}

// ParseEmployeeCSV parses and validates a CSV staff roster without touching the database.
// If any row has an error, the full list of row errors is returned so HR can fix them in one pass.
func ParseEmployeeCSV(raw string, currency money.Currency) ([]ParsedCSVEmployee, []CSVRowError, error) {
	trimmed := strings.TrimSpace(strings.TrimPrefix(raw, "\uFEFF"))
	if trimmed == "" {
		return nil, nil, ErrEmptyCSV
	}

	r := csv.NewReader(strings.NewReader(trimmed))
	r.FieldsPerRecord = -1
	r.TrimLeadingSpace = true

	headerRow, err := r.Read()
	if err != nil {
		if errors.Is(err, io.EOF) {
			return nil, nil, ErrEmptyCSV
		}
		return nil, nil, fmt.Errorf("csv import: invalid header: %w", err)
	}

	cols := make(map[string]int, len(headerRow))
	for i, h := range headerRow {
		key := strings.ToLower(strings.TrimSpace(h))
		key = strings.ReplaceAll(key, " ", "_")
		cols[key] = i
	}

	_, hasName := cols["name"]
	_, hasEmail := cols["email"]
	_, hasAcct := cols["account_number"]
	_, hasBank := cols["bank_code"]
	_, hasSalNaira := cols["salary_naira"]
	_, hasSal := cols["salary"]
	_, hasSalKobo := cols["salary_kobo"]
	_, hasHrNaira := cols["hourly_rate_naira"]
	_, hasHr := cols["hourly_rate"]
	_, hasHrKobo := cols["hourly_rate_kobo"]

	hasPay := hasSalNaira || hasSal || hasSalKobo || hasHrNaira || hasHr || hasHrKobo
	if !hasName || !hasEmail || !hasAcct || !hasBank || !hasPay {
		return nil, nil, ErrMissingCSVColumns
	}

	get := func(rec []string, keys ...string) string {
		for _, k := range keys {
			if idx, ok := cols[k]; ok && idx < len(rec) {
				v := strings.TrimSpace(rec[idx])
				if v != "" {
					return v
				}
			}
		}
		return ""
	}

	requiresBVN := currency == money.NGN
	seenEmails := make(map[string]int)
	seenPhones := make(map[string]int)

	var out []ParsedCSVEmployee
	var rowErrs []CSVRowError
	rowNum := 1 // 1 = header

	for {
		rec, err := r.Read()
		if errors.Is(err, io.EOF) {
			break
		}
		rowNum++
		if err != nil {
			rowErrs = append(rowErrs, CSVRowError{Row: rowNum, Field: "row", Message: "malformed CSV line"})
			continue
		}

		// Skip completely blank lines at the end of Excel exports.
		allEmpty := true
		for _, cell := range rec {
			if strings.TrimSpace(cell) != "" {
				allEmpty = false
				break
			}
		}
		if allEmpty {
			continue
		}

		if len(out)+len(rowErrs) >= MaxCSVImportRows {
			return nil, nil, ErrTooManyCSVRows
		}

		name := get(rec, "name", "full_name")
		email := strings.ToLower(get(rec, "email"))
		phone := get(rec, "phone", "phone_number")
		acct := get(rec, "account_number")
		bank := get(rec, "bank_code")
		bvn := get(rec, "bvn")
		wageRaw := strings.ToLower(get(rec, "wage_type"))

		// Pad stripped leading zeros that Excel often drops from 10-digit NUBANs and 3-digit bank codes.
		if currency == money.NGN {
			if len(acct) > 0 && len(acct) < 10 && digitsOnly(acct) {
				acct = strings.Repeat("0", 10-len(acct)) + acct
			}
			if len(bank) > 0 && len(bank) < 3 && digitsOnly(bank) {
				bank = strings.Repeat("0", 3-len(bank)) + bank
			}
		}

		hasRowErr := false
		addErr := func(field, msg string) {
			hasRowErr = true
			rowErrs = append(rowErrs, CSVRowError{Row: rowNum, Name: name, Field: field, Message: msg})
		}

		if len(name) < 2 {
			addErr("name", "name is required (at least 2 characters)")
		}
		if email == "" || !strings.Contains(email, "@") || !strings.Contains(email, ".") {
			addErr("email", "valid email address is required")
		} else if firstRow, dup := seenEmails[email]; dup {
			addErr("email", fmt.Sprintf("duplicate email in CSV (already on row %d)", firstRow))
		} else {
			seenEmails[email] = rowNum
		}

		if phone != "" {
			if !validate.Phone(phone) {
				addErr("phone", "phone must be in international format, e.g. +2348012345678")
			} else if firstRow, dup := seenPhones[phone]; dup {
				addErr("phone", fmt.Sprintf("duplicate phone in CSV (already on row %d)", firstRow))
			} else {
				seenPhones[phone] = rowNum
			}
		}

		if requiresBVN && !validate.BVN(bvn) {
			addErr("bvn", "BVN is required and must be 11 digits")
		}
		if msg := validate.BankDetails(currency, acct, bank); msg != "" {
			addErr("account_number", msg)
		}

		wageType := models.WageSalaried
		switch wageRaw {
		case "", "salaried", "monthly":
			wageType = models.WageSalaried
		case "hourly", "shift":
			wageType = models.WageHourly
		default:
			addErr("wage_type", "wage_type must be 'salaried' or 'hourly'")
		}

		var salaryKobo, hourlyKobo money.Kobo
		switch wageType {
		case models.WageSalaried:
			if rawKobo := get(rec, "salary_kobo"); rawKobo != "" {
				k, perr := parseWholeKobo(rawKobo)
				if perr != nil || !k.IsPositive() {
					addErr("salary", "salary_kobo must be a positive whole number")
				} else {
					salaryKobo = k
				}
			} else {
				k, perr := parseNairaStringToKobo(get(rec, "salary_naira", "salary"))
				if perr != nil || !k.IsPositive() {
					addErr("salary_naira", "monthly salary in Naira is required for salaried staff (e.g. 150000)")
				} else {
					salaryKobo = k
				}
			}
		case models.WageHourly:
			if rawKobo := get(rec, "hourly_rate_kobo"); rawKobo != "" {
				k, perr := parseWholeKobo(rawKobo)
				if perr != nil || !k.IsPositive() {
					addErr("hourly_rate_kobo", "hourly_rate_kobo must be a positive whole number")
				} else {
					hourlyKobo = k
				}
			} else {
				k, perr := parseNairaStringToKobo(get(rec, "hourly_rate_naira", "hourly_rate"))
				if perr != nil || !k.IsPositive() {
					addErr("hourly_rate_naira", "hourly rate in Naira is required for hourly staff (e.g. 2500)")
				} else {
					hourlyKobo = k
				}
			}
		}

		if !hasRowErr {
			out = append(out, ParsedCSVEmployee{
				Row:            rowNum,
				Name:           name,
				Email:          email,
				Phone:          phone,
				AccountNumber:  acct,
				BankCode:       bank,
				BVN:            bvn,
				WageType:       wageType,
				Salary:         salaryKobo,
				HourlyRateKobo: hourlyKobo,
			})
		}
	}

	if len(out) == 0 && len(rowErrs) == 0 {
		return nil, nil, ErrEmptyCSV
	}
	return out, rowErrs, nil
}

func digitsOnly(s string) bool {
	for i := 0; i < len(s); i++ {
		if s[i] < '0' || s[i] > '9' {
			return false
		}
	}
	return len(s) > 0
}

func parseWholeKobo(s string) (money.Kobo, error) {
	clean := strings.ReplaceAll(strings.TrimSpace(s), ",", "")
	v, err := strconv.ParseInt(clean, 10, 64)
	if err != nil || v <= 0 {
		return 0, errors.New("invalid kobo")
	}
	return money.Kobo(v), nil
}

// parseNairaStringToKobo converts human Naira text ("150,000", "₦150000.50") to integer kobo without floats.
func parseNairaStringToKobo(s string) (money.Kobo, error) {
	clean := strings.TrimSpace(s)
	clean = strings.TrimPrefix(clean, "₦")
	clean = strings.TrimPrefix(clean, "NGN")
	clean = strings.ReplaceAll(strings.TrimSpace(clean), ",", "")
	if clean == "" {
		return 0, errors.New("empty amount")
	}

	parts := strings.Split(clean, ".")
	if len(parts) > 2 {
		return 0, errors.New("too many decimal points")
	}
	wholePart := parts[0]
	if wholePart == "" {
		wholePart = "0"
	}
	whole, err := strconv.ParseInt(wholePart, 10, 64)
	if err != nil || whole < 0 {
		return 0, errors.New("invalid whole naira")
	}

	var frac int64
	if len(parts) == 2 {
		f := parts[1]
		switch len(f) {
		case 0:
			frac = 0
		case 1:
			v, ferr := strconv.ParseInt(f, 10, 64)
			if ferr != nil || v < 0 {
				return 0, errors.New("invalid kobo decimals")
			}
			frac = v * 10
		case 2:
			v, ferr := strconv.ParseInt(f, 10, 64)
			if ferr != nil || v < 0 {
				return 0, errors.New("invalid kobo decimals")
			}
			frac = v
		default:
			return 0, errors.New("at most 2 decimal places allowed")
		}
	}

	if whole > (1<<62)/100 {
		return 0, errors.New("amount too large")
	}
	return money.Kobo(whole*100 + frac), nil
}
