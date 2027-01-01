//go:build integration

package workers

import (
	"context"
	"encoding/json"
	"testing"

	"go-payroll-engine/internal/integrations/provider"
	"go-payroll-engine/internal/models"
	"go-payroll-engine/internal/testutil"
	"go-payroll-engine/pkg/money"

	"github.com/hibiken/asynq"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
)

func setVerification(t *testing.T, orgID string, s models.VerificationStatus) {
	t.Helper()
	require.NoError(t, models.DB.Exec("UPDATE organizations SET verification_status = ? WHERE id = ?", s, orgID).Error)
}

// A payout can wait in the queue while its business is locked. Each worker must
// look again before it asks a bank for money, and pay once the lock is lifted.
func TestPayouts_HeldWhileBusinessIsNotVerified(t *testing.T) {
	skipIfNoDB(t)
	advOrg, advID := seedApprovedAdvanceForWorker(t, money.FromNaira(5_000))
	grantOrg, grantID := seedPendingGrant(t, money.FromNaira(5_000))
	testutil.UseAppRoleDB(t) // production-shaped role: RLS applies
	fp := &fakeProvider{name: "fake", result: provider.TransferResult{Accepted: true, ProviderReference: "REF"}}
	reg := provider.NewRegistry(fp)
	pay := func() []error {
		return []error{
			runDisbursementTask(t, NewEWADisbursementHandler(reg), advOrg, advID),
			runGrantTask(t, NewHardshipGrantDisbursementHandler(reg), grantOrg, grantID),
		}
	}

	for _, s := range []models.VerificationStatus{models.VerificationRejected, models.VerificationPending, models.VerificationUnverified} {
		setVerification(t, advOrg, s)
		setVerification(t, grantOrg, s)
		for _, err := range pay() {
			require.ErrorIs(t, err, models.ErrBusinessNotVerified)
			assert.NotErrorIs(t, err, asynq.SkipRetry, "it must be tried again later")
		}
	}
	assert.Empty(t, fp.requests, "no bank may be asked for money")
	g, _ := loadGrant(t, grantOrg, grantID)
	assert.Equal(t, models.GrantPending, g.Status, "held, not reversed")

	setVerification(t, advOrg, models.VerificationVerified)
	setVerification(t, grantOrg, models.VerificationVerified)
	for _, err := range pay() {
		require.NoError(t, err)
	}
	assert.Len(t, fp.requests, 2)
}

func TestPayroll_NotSentWhileBusinessIsNotVerified(t *testing.T) {
	skipIfNoDB(t)
	orgID, payrollID := seedPendingBatch(t, 2)
	bank := newRecordingMonnify(t)
	for k, v := range map[string]string{"MONNIFY_BASE_URL": bank.server.URL, "MOCK_MODE": "false", "MONNIFY_API_KEY": "k",
		"MONNIFY_SECRET_KEY": "s", "MONNIFY_SOURCE_WALLET": "0123456789"} {
		t.Setenv(k, v)
	}
	h := NewPayrollHandler()
	payload, err := json.Marshal(map[string]string{"payroll_id": payrollID, "org_id": orgID})
	require.NoError(t, err)
	run := func() error {
		return h.ProcessPayrollTask(context.Background(), asynq.NewTask(TypeProcessPayroll, payload))
	}
	status := func() (p models.Payroll) {
		require.NoError(t, models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
			return tx.First(&p, "id = ?", payrollID).Error
		}))
		return p
	}

	setVerification(t, orgID, models.VerificationRejected)
	for range 2 { // the second run finds it already failed
		require.ErrorIs(t, run(), models.ErrBusinessNotVerified)
		assert.Equal(t, models.PayrollFailed, status().Status, "the admin can see it and try again")
	}
	assert.Empty(t, bank.references())
	for _, it := range itemsFor(t, payrollID) {
		assert.Equal(t, models.PayrollPending, it.Status, "nothing was sent, so every line can still be paid")
	}

	setVerification(t, orgID, models.VerificationVerified)
	require.NoError(t, run())
	assert.Len(t, bank.references(), 2)
}
