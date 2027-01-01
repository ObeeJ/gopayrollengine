//go:build integration

package services

import (
	"context"
	"testing"
	"time"

	"go-payroll-engine/internal/models"
	"go-payroll-engine/pkg/money"

	"github.com/google/uuid"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func seedPayrollItem(t *testing.T, orgID, empID string, amount money.Kobo, status models.PayrollStatus, settled time.Time) {
	t.Helper()
	pid := "PAY-" + uuid.New().String()[:8]
	require.NoError(t, models.DB.Exec(
		"INSERT INTO payrolls (id, organization_id, period, total_amount, status, pending_count, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 0, NOW(), NOW())",
		pid, orgID, "p-"+uuid.New().String()[:8], int64(amount), string(models.PayrollCompleted)).Error)
	require.NoError(t, models.DB.Exec(
		"INSERT INTO payroll_items (id, organization_id, payroll_id, employee_id, employee_name, amount, status, settled_at, created_at, updated_at) VALUES (?, ?, ?, ?, 'x', ?, ?, ?, NOW(), NOW())",
		"ITEM-"+uuid.New().String()[:8], orgID, pid, empID, int64(amount), string(status), settled).Error)
}

func seedAdvance(t *testing.T, orgID, empID string, amount money.Kobo, status models.AdvanceStatus, at time.Time) {
	t.Helper()
	require.NoError(t, models.DB.Exec(
		"INSERT INTO ewa_advances (id, organization_id, employee_id, period, amount_kobo, status, accrued_at_request_kobo, available_at_request_kobo, created_at, updated_at) VALUES (?, ?, ?, '2026-11', ?, ?, 0, 0, ?, ?)",
		"ADV-"+uuid.New().String()[:8], orgID, empID, int64(amount), string(status), at, at).Error)
}

// The statement must count only what the bank confirmed, only in the asked month,
// only for the asked organisation — and price it exactly as pricing.go says.
func TestBillingStatement_CountsOnlyConfirmedPayoutsInMonthForThisOrg(t *testing.T) {
	skipIfNoDB(t)
	orgID, empID := seedWorker(t, money.FromNaira(300_000))
	otherOrg, otherEmp := seedWorker(t, money.FromNaira(300_000))

	now := time.Date(2026, 11, 15, 12, 0, 0, 0, time.UTC)
	inMonth := now
	lastMonth := now.AddDate(0, -1, 0)

	seedPayrollItem(t, orgID, empID, money.FromNaira(3_000_000), models.PayrollCompleted, inMonth)
	seedPayrollItem(t, orgID, empID, money.FromNaira(4_000_000), models.PayrollCompleted, inMonth)
	seedPayrollItem(t, orgID, empID, money.FromNaira(1_000_000), models.PayrollFailed, inMonth)           // not confirmed: free
	seedPayrollItem(t, orgID, empID, money.FromNaira(2_000_000), models.PayrollProcessing, inMonth)       // still with the bank: not yet
	seedPayrollItem(t, orgID, empID, money.FromNaira(9_000_000), models.PayrollCompleted, lastMonth)      // another month
	seedPayrollItem(t, otherOrg, otherEmp, money.FromNaira(50_000_000), models.PayrollCompleted, inMonth) // another tenant

	seedAdvance(t, orgID, empID, money.FromNaira(100_000), models.AdvanceDisbursed, inMonth)
	seedAdvance(t, orgID, empID, money.FromNaira(50_000), models.AdvanceDeclined, inMonth) // never left the pool
	seedAdvance(t, orgID, empID, money.FromNaira(25_000), models.AdvanceSettled, inMonth)

	svc := NewBillingService()
	st, err := svc.Statement(context.Background(), orgID, "", now)
	require.NoError(t, err)

	assert.Equal(t, "2026-11", st.Month)
	assert.Equal(t, money.FromNaira(7_000_000), st.Payroll.VolumeKobo, "only the two confirmed in-month payouts")
	assert.Equal(t, 2, st.Payroll.Payouts)
	// ₦5M × 1.2% + ₦2M × 0.95% = 60,000 + 19,000
	assert.Equal(t, money.FromNaira(79_000), st.Payroll.FeeKobo)
	assert.Equal(t, money.FromNaira(125_000), st.Advances.VolumeKobo, "disbursed + settled, not declined")
	assert.Equal(t, money.FromNaira(1_250), st.Advances.FeeKobo)
	assert.Equal(t, money.FromNaira(80_250), st.TotalFeeKobo)
	assert.Equal(t, money.Kobo(2*2500), st.TransferFeesAbsorbedKobo, "2 payouts × ₦25 absorbed by us")
	require.NotNil(t, st.NextTier)
	assert.Equal(t, money.FromNaira(13_000_000), st.NextTier.RemainingKobo)
	assert.EqualValues(t, 75, st.NextTier.RateBps)

	// A quote on top of this month's volume starts in the band that volume has reached.
	q, err := svc.Quote(context.Background(), orgID, money.FromNaira(5_000_000), now)
	require.NoError(t, err)
	// ₦5M, all of it between ₦7M and ₦12M, at 0.95%
	assert.Equal(t, money.FromNaira(47_500), q.FeeKobo)
	assert.Equal(t, money.FromNaira(7_000_000), q.MonthToDateKobo)
	assert.Equal(t, money.FromNaira(5_047_500), q.TotalDebitKobo)

	// The other tenant's ₦50M and last month's ₦9M never leaked in; ask for last month explicitly.
	prev, err := svc.Statement(context.Background(), orgID, "2026-10", now)
	require.NoError(t, err)
	assert.Equal(t, money.FromNaira(9_000_000), prev.Payroll.VolumeKobo)
}

func TestBillingStatement_EmptyMonthIsZeroNotAnError(t *testing.T) {
	skipIfNoDB(t)
	orgID, _ := seedWorker(t, money.FromNaira(300_000))
	st, err := NewBillingService().Statement(context.Background(), orgID, "", time.Now())
	require.NoError(t, err)
	assert.Zero(t, st.TotalFeeKobo)
	assert.Zero(t, st.Payroll.Payouts)
	assert.Empty(t, st.Payroll.Lines)
}
