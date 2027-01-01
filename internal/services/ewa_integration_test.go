//go:build integration

package services

import (
	"context"
	"os"
	"testing"
	"time"

	"go-payroll-engine/internal/models"
	"go-payroll-engine/internal/workers"
	"go-payroll-engine/pkg/money"

	"github.com/google/uuid"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

func TestMain(m *testing.M) {
	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		os.Exit(m.Run())
	}
	db, err := gorm.Open(postgres.Open(dsn), &gorm.Config{})
	if err != nil {
		panic(err)
	}
	models.DB = db
	models.InitEncryption()

	// RequestAdvance enqueues a disbursement task after commit, so this suite
	// needs a real Asynq client wired to a reachable Redis — without it,
	// workers.Client stays nil and the enqueue call panics the first time any
	// test here calls RequestAdvance. REDIS_URL matches the CI redis service
	// and any local Redis started for this suite.
	workers.InitAsynqClient()
	defer workers.CloseAsynqClient()

	os.Exit(m.Run())
}

func skipIfNoDB(t *testing.T) {
	t.Helper()
	if os.Getenv("DATABASE_URL") == "" {
		t.Skip("DATABASE_URL not set — skipping EWA integration test")
	}
}

// seedWorker creates an org with one active salaried employee.
// ngnMoney builds a whole-Naira Money for test readability.
func ngnMoney(naira int64) money.Money {
	return money.Money{Minor: naira * 100, Currency: money.NGN}
}

func seedWorker(t *testing.T, salary money.Kobo) (orgID, employeeID string) {
	t.Helper()
	orgID = "ORG-" + uuid.New().String()[:8]
	employeeID = "EMP-" + uuid.New().String()[:8]

	require.NoError(t, models.DB.Exec(
		"INSERT INTO organizations (id, name, created_at, updated_at) VALUES (?, ?, NOW(), NOW())",
		orgID, "ewa test org",
	).Error)

	require.NoError(t, models.DB.Create(&models.Employee{
		ID:             employeeID,
		OrganizationID: orgID,
		Name:           "Ada",
		Email:          models.EncryptedString("ada-" + uuid.New().String()[:8] + "@example.com"),
		AccountNumber:  models.EncryptedString("0123456789"),
		BankCode:       models.EncryptedString("058"),
		Salary:         salary,
		IsActive:       true,
	}).Error)

	return orgID, employeeID
}

// --- Ledger -----------------------------------------------------------------

func TestPostTransaction_BalancedPostingAndDerivedBalance(t *testing.T) {
	skipIfNoDB(t)
	orgID, employeeID := seedWorker(t, money.FromNaira(300_000))

	err := models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
		receivable, err := models.EnsureAccount(tx, orgID, employeeID, models.AccountAdvanceReceivable, money.NGN)
		require.NoError(t, err)
		cash, err := models.EnsureAccount(tx, orgID, "", models.AccountCashSettlement, money.NGN)
		require.NoError(t, err)

		_, err = models.PostTransaction(tx, models.PostingRequest{
			OrgID:          orgID,
			Kind:           "ewa_advance",
			IdempotencyKey: "adv-1",
			Entries: []models.EntryInput{
				{AccountID: receivable.ID, Direction: models.Debit, Amount: ngnMoney(20_000)},
				{AccountID: cash.ID, Direction: models.Credit, Amount: ngnMoney(20_000)},
			},
		})
		require.NoError(t, err)

		// Balances are derived from entries, never read off a stored column.
		recvBal, err := models.AccountBalance(tx, receivable.ID)
		require.NoError(t, err)
		assert.Equal(t, ngnMoney(20_000), recvBal,
			"debit-normal receivable should be positive after a debit")

		cashBal, err := models.AccountBalance(tx, cash.ID)
		require.NoError(t, err)
		assert.Equal(t, ngnMoney(20_000), cashBal,
			"credit-normal cash account should be positive after a credit")
		return nil
	})
	require.NoError(t, err)
}

// A retried disbursement must not post twice. This is the difference between a
// network blip and paying someone the same advance again.
func TestPostTransaction_IsIdempotent(t *testing.T) {
	skipIfNoDB(t)
	orgID, employeeID := seedWorker(t, money.FromNaira(300_000))

	post := func() string {
		var txID string
		require.NoError(t, models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
			recv, err := models.EnsureAccount(tx, orgID, employeeID, models.AccountAdvanceReceivable, money.NGN)
			require.NoError(t, err)
			cash, err := models.EnsureAccount(tx, orgID, "", models.AccountCashSettlement, money.NGN)
			require.NoError(t, err)

			ltx, err := models.PostTransaction(tx, models.PostingRequest{
				OrgID:          orgID,
				Kind:           "ewa_advance",
				IdempotencyKey: "same-key",
				Entries: []models.EntryInput{
					{AccountID: recv.ID, Direction: models.Debit, Amount: ngnMoney(10_000)},
					{AccountID: cash.ID, Direction: models.Credit, Amount: ngnMoney(10_000)},
				},
			})
			require.NoError(t, err)
			txID = ltx.ID
			return nil
		}))
		return txID
	}

	first := post()
	second := post()
	assert.Equal(t, first, second, "a replay must return the original transaction")

	var entryCount int64
	require.NoError(t, models.DB.Model(&models.LedgerEntry{}).
		Where("organization_id = ?", orgID).Count(&entryCount).Error)
	assert.Equal(t, int64(2), entryCount, "a replay must not write more entries")
}

// The deferred constraint trigger is the real guarantee. Even if application
// validation were bypassed, an unbalanced transaction must not commit.
func TestPostTransaction_UnbalancedIsRejectedByDatabase(t *testing.T) {
	skipIfNoDB(t)
	orgID, employeeID := seedWorker(t, money.FromNaira(300_000))

	err := models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
		recv, err := models.EnsureAccount(tx, orgID, employeeID, models.AccountAdvanceReceivable, money.NGN)
		require.NoError(t, err)
		cash, err := models.EnsureAccount(tx, orgID, "", models.AccountCashSettlement, money.NGN)
		require.NoError(t, err)

		ltx := models.LedgerTransaction{
			OrganizationID: orgID, Kind: "forced", IdempotencyKey: "forced-1",
		}
		if err := tx.Create(&ltx).Error; err != nil {
			return err
		}
		// Insert the entries directly, bypassing ValidatePosting entirely.
		return tx.Create(&[]models.LedgerEntry{
			{TransactionID: ltx.ID, AccountID: recv.ID, OrganizationID: orgID,
				Direction: models.Debit, AmountMinor: 20_000_00, Currency: money.NGN},
			{TransactionID: ltx.ID, AccountID: cash.ID, OrganizationID: orgID,
				Direction: models.Credit, AmountMinor: 19_000_00, Currency: money.NGN},
		}).Error
	})

	require.Error(t, err, "the database must reject an unbalanced transaction at commit")
	assert.Contains(t, err.Error(), "unbalanced")

	var leaked int64
	require.NoError(t, models.DB.Model(&models.LedgerEntry{}).
		Where("organization_id = ?", orgID).Count(&leaked).Error)
	assert.Zero(t, leaked, "no entries may survive a rejected transaction")
}

// --- EWA end to end ---------------------------------------------------------

func TestRequestAdvance_ApprovedPostsLedgerAndCapsAtEarnings(t *testing.T) {
	skipIfNoDB(t)
	salary := money.FromNaira(300_000)
	orgID, employeeID := seedWorker(t, salary)
	svc := newTestEWA()

	el, err := svc.GetEligibility(context.Background(), orgID, employeeID, testNow())
	require.NoError(t, err)
	require.False(t, el.Blocked, "a fresh worker mid-period should be eligible: %s", el.BlockedReason)

	// The defining invariant: never more than what has actually been earned.
	assert.LessOrEqual(t, int64(el.Available), int64(el.AccruedToDate),
		"available must never exceed accrued wages")
	require.True(t, el.Available.IsPositive(), "expected some availability mid-period")

	advance, _, err := svc.RequestAdvance(
		context.Background(), orgID, employeeID, el.MinimumDraw, "idem-1", "127.0.0.1")
	require.NoError(t, err)
	require.Equal(t, models.AdvanceApproved, advance.Status)

	require.NoError(t, models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
		recv, err := models.EnsureAccount(tx, orgID, employeeID, models.AccountAdvanceReceivable, money.NGN)
		require.NoError(t, err)
		bal, err := models.AccountBalance(tx, recv.ID)
		require.NoError(t, err)
		assert.Equal(t, money.NGNFromKobo(el.MinimumDraw), bal, "the advance must appear as a receivable")
		return nil
	}))
}

// Asking for more than has been earned must be refused, and the refusal must be
// recorded — a pattern of declines is a signal, not noise to discard.
func TestRequestAdvance_OverEarningsIsDeclinedAndRecorded(t *testing.T) {
	skipIfNoDB(t)
	orgID, employeeID := seedWorker(t, money.FromNaira(300_000))
	svc := newTestEWA()

	advance, _, err := svc.RequestAdvance(
		context.Background(), orgID, employeeID, money.FromNaira(10_000_000), "idem-big", "127.0.0.1")

	require.ErrorIs(t, err, ErrAdvanceDeclined)
	require.NotNil(t, advance)
	assert.Equal(t, models.AdvanceDeclined, advance.Status)
	assert.Equal(t, DeclineExceedsEarned, advance.DeclineReason)

	// A declined advance is not money owed.
	require.NoError(t, models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
		var count int64
		require.NoError(t, tx.Model(&models.LedgerEntry{}).
			Where("organization_id = ?", orgID).Count(&count).Error)
		assert.Zero(t, count, "a declined request must not post ledger entries")
		return nil
	}))
}

// RequestAdvance's decline path persists DependencyTier straight from
// el.Dependency.Tier — but policy-disabled, inactive-account, and
// no-salary-on-file all return from eligibilityTx before ScoreDependency
// ever runs (see eligibilityTx's early-return blocks), so before
// el.Dependency.Tier defaulted to Healthy, this was Go's zero value "" —
// which ewa_advances.dependency_tier's CHECK constraint rejects outright,
// turning a routine decline into a 500. Existing coverage for these three
// reasons only ever called GetEligibility, never RequestAdvance, so this
// never surfaced. Each of the next three tests calls RequestAdvance
// specifically, because that's the path that actually writes the row.

func TestRequestAdvance_PolicyDisabledDeclinesCleanly(t *testing.T) {
	skipIfNoDB(t)
	orgID, employeeID := seedWorker(t, money.FromNaira(300_000))
	require.NoError(t, models.DB.Create(&models.EWAPolicy{
		OrganizationID:  orgID,
		Enabled:         false,
		AbsoluteCapKobo: money.FromNaira(200_000),
		MinDrawKobo:     money.FromNaira(1_000),
	}).Error)
	svc := newTestEWA()

	advance, _, err := svc.RequestAdvance(
		context.Background(), orgID, employeeID, money.FromNaira(10_000), "idem-disabled", "127.0.0.1")

	require.ErrorIs(t, err, ErrAdvanceDeclined)
	require.NotNil(t, advance)
	assert.Equal(t, models.AdvanceDeclined, advance.Status)
	assert.Equal(t, DeclineEWADisabled, advance.DeclineReason)
	assert.Equal(t, models.TierHealthy, advance.DependencyTier)
}

func TestRequestAdvance_InactiveAccountDeclinesCleanly(t *testing.T) {
	skipIfNoDB(t)
	orgID, employeeID := seedWorker(t, money.FromNaira(300_000))
	require.NoError(t, models.DB.Model(&models.Employee{}).Where("id = ?", employeeID).
		Update("is_active", false).Error)
	svc := newTestEWA()

	advance, _, err := svc.RequestAdvance(
		context.Background(), orgID, employeeID, money.FromNaira(10_000), "idem-inactive", "127.0.0.1")

	require.ErrorIs(t, err, ErrAdvanceDeclined)
	require.NotNil(t, advance)
	assert.Equal(t, models.AdvanceDeclined, advance.Status)
	assert.Equal(t, DeclineInactiveAccount, advance.DeclineReason)
	assert.Equal(t, models.TierHealthy, advance.DependencyTier)
}

func TestRequestAdvance_NoSalaryOnFileDeclinesCleanly(t *testing.T) {
	skipIfNoDB(t)
	orgID, employeeID := seedWorker(t, 0)
	svc := newTestEWA()

	advance, _, err := svc.RequestAdvance(
		context.Background(), orgID, employeeID, money.FromNaira(10_000), "idem-nosalary", "127.0.0.1")

	require.ErrorIs(t, err, ErrAdvanceDeclined)
	require.NotNil(t, advance)
	assert.Equal(t, models.AdvanceDeclined, advance.Status)
	assert.Equal(t, DeclineNoSalaryOnFile, advance.DeclineReason)
	assert.Equal(t, models.TierHealthy, advance.DependencyTier)
}

func TestRequestAdvance_IsIdempotent(t *testing.T) {
	skipIfNoDB(t)
	orgID, employeeID := seedWorker(t, money.FromNaira(300_000))
	svc := newTestEWA()

	first, _, err := svc.RequestAdvance(
		context.Background(), orgID, employeeID, money.FromNaira(1_000), "same-request", "127.0.0.1")
	require.NoError(t, err)

	second, _, err := svc.RequestAdvance(
		context.Background(), orgID, employeeID, money.FromNaira(1_000), "same-request", "127.0.0.1")
	require.NoError(t, err)

	assert.Equal(t, first.ID, second.ID, "a retried request must not create a second advance")

	var count int64
	require.NoError(t, models.DB.Model(&models.EWAAdvance{}).
		Where("organization_id = ?", orgID).Count(&count).Error)
	assert.Equal(t, int64(1), count)
}

// markDisbursed drives an approved advance to disbursed. Stands in for the
// Monnify transfer that Phase 2 will perform.
func markDisbursed(t *testing.T, orgID, advanceID string) {
	t.Helper()
	require.NoError(t, models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
		adv := models.EWAAdvance{ID: advanceID}
		return models.TransitionAdvance(tx, &adv, models.AdvanceApproved, models.AdvanceDisbursed)
	}))
}

// An advance that was approved but never actually paid out must NOT be deducted
// from wages. Withholding pay for money the worker never received is wage theft,
// not an accounting rounding decision. It is cancelled and its receivable
// reversed instead.
func TestSettleAdvancesForPayrollItem_UndisbursedAdvanceIsCancelledNotDeducted(t *testing.T) {
	skipIfNoDB(t)
	orgID, employeeID := seedWorker(t, money.FromNaira(300_000))
	svc := newTestEWA()

	advance, _, err := svc.RequestAdvance(
		context.Background(), orgID, employeeID, money.FromNaira(4_000), "undisbursed-1", "127.0.0.1")
	require.NoError(t, err)
	require.Equal(t, models.AdvanceApproved, advance.Status, "left undisbursed on purpose")

	period := time.Now().Format(PeriodLayout)

	var withheld money.Kobo
	require.NoError(t, models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
		var err error
		withheld, err = svc.SettleAdvancesForPayrollItem(tx, orgID, employeeID, period, "ITEM-X", money.FromNaira(300_000))
		return err
	}))

	assert.Equal(t, money.Zero, withheld,
		"nothing may be withheld for an advance that was never disbursed")

	var after models.EWAAdvance
	require.NoError(t, models.DB.First(&after, "id = ?", advance.ID).Error)
	assert.Equal(t, models.AdvanceCancelled, after.Status)

	require.NoError(t, models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
		recv, err := models.EnsureAccount(tx, orgID, employeeID, models.AccountAdvanceReceivable, money.NGN)
		require.NoError(t, err)
		bal, err := models.AccountBalance(tx, recv.ID)
		require.NoError(t, err)
		assert.Equal(t, ngnMoney(0), bal,
			"the cancellation must reverse the original receivable")
		return nil
	}))
}

// The loop that makes EWA solvent: an advance taken during the period must come
// back out of that period's payroll, and the receivable must return to zero.
func TestSettleAdvancesForPayrollItem_RecoversTheAdvance(t *testing.T) {
	skipIfNoDB(t)
	salary := money.FromNaira(300_000)
	orgID, employeeID := seedWorker(t, salary)
	svc := newTestEWA()

	drawn := money.FromNaira(5_000)
	advance, _, err := svc.RequestAdvance(
		context.Background(), orgID, employeeID, drawn, "settle-1", "127.0.0.1")
	require.NoError(t, err)
	require.Equal(t, models.AdvanceApproved, advance.Status)

	// Disbursement execution is Phase 2 (see docs/EWA_ROADMAP.md); until it is
	// wired, drive the transition directly so settlement can be exercised.
	markDisbursed(t, orgID, advance.ID)

	period := time.Now().Format(PeriodLayout)
	payrollItemID := "ITEM-" + uuid.New().String()[:8]

	var withheld money.Kobo
	require.NoError(t, models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
		var err error
		withheld, err = svc.SettleAdvancesForPayrollItem(tx, orgID, employeeID, period, payrollItemID, salary)
		return err
	}))

	assert.Equal(t, drawn, withheld, "the full advance must be withheld from payroll")

	var settled models.EWAAdvance
	require.NoError(t, models.DB.First(&settled, "id = ?", advance.ID).Error)
	assert.Equal(t, models.AdvanceSettled, settled.Status)
	require.NotNil(t, settled.SettledPayrollItemID)
	assert.Equal(t, payrollItemID, *settled.SettledPayrollItemID)

	require.NoError(t, models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
		recv, err := models.EnsureAccount(tx, orgID, employeeID, models.AccountAdvanceReceivable, money.NGN)
		require.NoError(t, err)
		bal, err := models.AccountBalance(tx, recv.ID)
		require.NoError(t, err)
		assert.Equal(t, ngnMoney(0), bal,
			"after settlement the worker owes nothing — debit and credit cancel")
		return nil
	}))
}

// Settlement must not run twice for the same advance: that would credit the
// receivable a second time and make a still-outstanding debt look repaid.
func TestSettleAdvancesForPayrollItem_IsIdempotent(t *testing.T) {
	skipIfNoDB(t)
	orgID, employeeID := seedWorker(t, money.FromNaira(300_000))
	svc := newTestEWA()

	drawn := money.FromNaira(3_000)
	advance, _, err := svc.RequestAdvance(
		context.Background(), orgID, employeeID, drawn, "settle-2", "127.0.0.1")
	require.NoError(t, err)
	markDisbursed(t, orgID, advance.ID)

	period := time.Now().Format(PeriodLayout)

	var first, second money.Kobo
	require.NoError(t, models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
		var err error
		first, err = svc.SettleAdvancesForPayrollItem(tx, orgID, employeeID, period, "ITEM-A", money.FromNaira(300_000))
		return err
	}))
	require.NoError(t, models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
		var err error
		second, err = svc.SettleAdvancesForPayrollItem(tx, orgID, employeeID, period, "ITEM-B", money.FromNaira(300_000))
		return err
	}))

	assert.Equal(t, drawn, first)
	assert.Equal(t, money.Zero, second, "a second settlement pass must withhold nothing")

	require.NoError(t, models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
		recv, err := models.EnsureAccount(tx, orgID, employeeID, models.AccountAdvanceReceivable, money.NGN)
		require.NoError(t, err)
		bal, err := models.AccountBalance(tx, recv.ID)
		require.NoError(t, err)
		assert.Equal(t, ngnMoney(0), bal, "the receivable must not go negative")
		return nil
	}))
}

// When a payroll item's gross pay can't cover a worker's full outstanding
// advance, settlement must recover as much as it can rather than either
// blocking the whole payroll batch or driving net pay negative. The advance
// stays Disbursed — not Settled — with the shortfall tracked in
// RecoveredKobo/RemainingKobo for a later payroll run to pick up.
func TestSettleAdvancesForPayrollItem_PartialWhenAvailableIsInsufficient(t *testing.T) {
	skipIfNoDB(t)
	orgID, employeeID := seedWorker(t, money.FromNaira(300_000))
	svc := newTestEWA()

	drawn := money.FromNaira(5_000)
	advance, _, err := svc.RequestAdvance(
		context.Background(), orgID, employeeID, drawn, "partial-1", "127.0.0.1")
	require.NoError(t, err)
	markDisbursed(t, orgID, advance.ID)

	period := time.Now().Format(PeriodLayout)
	available := money.FromNaira(2_000) // less than the 5,000 owed

	var withheld money.Kobo
	require.NoError(t, models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
		var err error
		withheld, err = svc.SettleAdvancesForPayrollItem(tx, orgID, employeeID, period, "ITEM-PARTIAL-1", available)
		return err
	}))

	assert.Equal(t, available, withheld, "only what's available may be withheld")

	var after models.EWAAdvance
	require.NoError(t, models.DB.First(&after, "id = ?", advance.ID).Error)
	assert.Equal(t, models.AdvanceDisbursed, after.Status, "a partially settled advance stays outstanding")
	assert.Equal(t, available, after.RecoveredKobo)
	assert.Equal(t, drawn-available, after.RemainingKobo())
	assert.Nil(t, after.SettledPayrollItemID, "not yet fully settled, so no settlement item is recorded")

	require.NoError(t, models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
		recv, err := models.EnsureAccount(tx, orgID, employeeID, models.AccountAdvanceReceivable, money.NGN)
		require.NoError(t, err)
		bal, err := models.AccountBalance(tx, recv.ID)
		require.NoError(t, err)
		assert.Equal(t, ngnMoney(3_000), bal, "the unrecovered 3,000 remains a live receivable")
		return nil
	}))
}

// A later payroll run — same advance, same period, a fresh payroll item —
// must be able to finish recovering what an earlier run's partial settlement
// left behind, and only then transition the advance to Settled.
func TestSettleAdvancesForPayrollItem_PartialThenCompletesOnNextRun(t *testing.T) {
	skipIfNoDB(t)
	orgID, employeeID := seedWorker(t, money.FromNaira(300_000))
	svc := newTestEWA()

	drawn := money.FromNaira(5_000)
	advance, _, err := svc.RequestAdvance(
		context.Background(), orgID, employeeID, drawn, "partial-2", "127.0.0.1")
	require.NoError(t, err)
	markDisbursed(t, orgID, advance.ID)

	period := time.Now().Format(PeriodLayout)

	require.NoError(t, models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
		_, err := svc.SettleAdvancesForPayrollItem(tx, orgID, employeeID, period, "ITEM-PARTIAL-2A", money.FromNaira(2_000))
		return err
	}))

	var second money.Kobo
	require.NoError(t, models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
		var err error
		second, err = svc.SettleAdvancesForPayrollItem(tx, orgID, employeeID, period, "ITEM-PARTIAL-2B", money.FromNaira(300_000))
		return err
	}))
	assert.Equal(t, money.FromNaira(3_000), second, "only the remaining 3,000 is left to withhold")

	var after models.EWAAdvance
	require.NoError(t, models.DB.First(&after, "id = ?", advance.ID).Error)
	assert.Equal(t, models.AdvanceSettled, after.Status)
	assert.Equal(t, drawn, after.RecoveredKobo)
	assert.Equal(t, money.Zero, after.RemainingKobo())
	require.NotNil(t, after.SettledPayrollItemID)
	assert.Equal(t, "ITEM-PARTIAL-2B", *after.SettledPayrollItemID, "the item that finished recovery is the one recorded")

	require.NoError(t, models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
		recv, err := models.EnsureAccount(tx, orgID, employeeID, models.AccountAdvanceReceivable, money.NGN)
		require.NoError(t, err)
		bal, err := models.AccountBalance(tx, recv.ID)
		require.NoError(t, err)
		assert.Equal(t, ngnMoney(0), bal, "fully recovered — nothing left owed")
		return nil
	}))
}

// With several outstanding advances and only enough available to cover some
// of them, the oldest draw must be recovered first, matching how a worker
// would expect their debts to be worked down.
func TestSettleAdvancesForPayrollItem_OldestAdvanceRecoveredFirst(t *testing.T) {
	skipIfNoDB(t)
	orgID, employeeID := seedWorker(t, money.FromNaira(300_000))
	svc := newTestEWA()

	period := time.Now().Format(PeriodLayout)

	older, _, err := svc.RequestAdvance(
		context.Background(), orgID, employeeID, money.FromNaira(3_000), "order-older", "127.0.0.1")
	require.NoError(t, err)
	markDisbursed(t, orgID, older.ID)

	// Inserted directly rather than through RequestAdvance: the cooling-off
	// guardrail would otherwise block a second draw for the same worker
	// moments after the first, which has nothing to do with what this test
	// checks — recovery order, not draw eligibility.
	newer := models.EWAAdvance{
		OrganizationID: orgID,
		EmployeeID:     employeeID,
		Period:         period,
		AmountKobo:     money.FromNaira(3_000),
		Status:         models.AdvanceDisbursed,
		DependencyTier: models.TierHealthy,
		RequestedAt:    older.RequestedAt.Add(time.Hour),
	}
	require.NoError(t, models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
		return tx.Create(&newer).Error
	}))
	// Enough to fully cover the older draw plus part of the newer one.
	available := money.FromNaira(4_000)

	require.NoError(t, models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
		_, err := svc.SettleAdvancesForPayrollItem(tx, orgID, employeeID, period, "ITEM-ORDER", available)
		return err
	}))

	var olderAfter, newerAfter models.EWAAdvance
	require.NoError(t, models.DB.First(&olderAfter, "id = ?", older.ID).Error)
	require.NoError(t, models.DB.First(&newerAfter, "id = ?", newer.ID).Error)

	assert.Equal(t, models.AdvanceSettled, olderAfter.Status, "the older draw is fully recovered first")
	assert.Equal(t, models.AdvanceDisbursed, newerAfter.Status, "the newer draw only gets what's left")
	assert.Equal(t, money.FromNaira(1_000), newerAfter.RecoveredKobo)
	assert.Equal(t, money.FromNaira(2_000), newerAfter.RemainingKobo())
}

// The defining case for multi-period advances: a draw made in one period
// whose own payroll couldn't fully recover it must be picked up by a *later*
// period's payroll run, however many periods later that turns out to be —
// not left stranded once its own period's payroll has already happened.
func TestSettleAdvancesForPayrollItem_CarriesRemainderIntoALaterPeriod(t *testing.T) {
	skipIfNoDB(t)
	orgID, employeeID := seedWorker(t, money.FromNaira(300_000))
	svc := newTestEWA()

	drawn := money.FromNaira(5_000)
	advance, _, err := svc.RequestAdvance(
		context.Background(), orgID, employeeID, drawn, "multi-period-1", "127.0.0.1")
	require.NoError(t, err)
	markDisbursed(t, orgID, advance.ID)

	// The draw's own period runs payroll and can only partly cover it.
	drawPeriod := time.Now().Format(PeriodLayout)
	require.NoError(t, models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
		_, err := svc.SettleAdvancesForPayrollItem(tx, orgID, employeeID, drawPeriod, "ITEM-AUG", money.FromNaira(2_000))
		return err
	}))

	var afterFirstRun models.EWAAdvance
	require.NoError(t, models.DB.First(&afterFirstRun, "id = ?", advance.ID).Error)
	require.Equal(t, models.AdvanceDisbursed, afterFirstRun.Status, "still owed after the first run")

	// Two periods later — skipping a period entirely, same as "settle across
	// September/October" — payroll runs again and finishes recovering it,
	// even though this later period's own `period` filter doesn't match the
	// advance's original Period column.
	laterPeriod := time.Now().AddDate(0, 2, 0).Format(PeriodLayout)
	var withheld money.Kobo
	require.NoError(t, models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
		var err error
		withheld, err = svc.SettleAdvancesForPayrollItem(tx, orgID, employeeID, laterPeriod, "ITEM-OCT", money.FromNaira(300_000))
		return err
	}))
	assert.Equal(t, money.FromNaira(3_000), withheld, "the 3,000 left over from the first run")

	var after models.EWAAdvance
	require.NoError(t, models.DB.First(&after, "id = ?", advance.ID).Error)
	assert.Equal(t, models.AdvanceSettled, after.Status)
	assert.Equal(t, drawn, after.RecoveredKobo)
	assert.Equal(t, money.Zero, after.RemainingKobo())
	require.NotNil(t, after.SettledPayrollItemID)
	assert.Equal(t, "ITEM-OCT", *after.SettledPayrollItemID)
}

// A worker's unresolved debt from an earlier period must keep reducing their
// draw cap in a later period — the calendar turning over doesn't erase what
// they still owe — while the per-period velocity guardrail (draws-this-period)
// must NOT count a draw made in a different period.
func TestOutstandingTx_PriorPeriodDebtReducesLaterPeriodCapButNotDrawCount(t *testing.T) {
	skipIfNoDB(t)
	orgID, employeeID := seedWorker(t, money.FromNaira(300_000))
	svc := newTestEWA()

	priorPeriod := time.Now().AddDate(0, -1, 0).Format(PeriodLayout)
	leftover := models.EWAAdvance{
		OrganizationID: orgID,
		EmployeeID:     employeeID,
		Period:         priorPeriod,
		AmountKobo:     money.FromNaira(5_000),
		RecoveredKobo:  money.FromNaira(2_000), // partially settled last period
		Status:         models.AdvanceDisbursed,
		DependencyTier: models.TierHealthy,
		RequestedAt:    time.Now().AddDate(0, -1, 0),
	}
	require.NoError(t, models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
		return tx.Create(&leftover).Error
	}))

	el, err := svc.GetEligibility(context.Background(), orgID, employeeID, testNow())
	require.NoError(t, err)

	assert.GreaterOrEqual(t, int64(el.Outstanding), int64(money.FromNaira(3_000)),
		"the 3,000 still owed from last period must count against this period's cap")
	assert.Equal(t, 0, el.DrawsThisPeriod,
		"a draw from a different period must not count against this period's velocity limit")
}

// setupRLSTestRole creates a NOSUPERUSER role the RLS assertions pivot into via
// SET LOCAL ROLE. Without it the test connects as postgres — a superuser, which
// bypasses RLS entirely, since FORCE applies to the table owner and not to
// superusers. A tenant-isolation test run as superuser passes for the wrong
// reason and proves nothing.
func setupRLSTestRole(t *testing.T) {
	t.Helper()
	require.NoError(t, models.DB.Exec(`
		-- Packages test in parallel on one database; take turns changing its roles.
		SELECT pg_advisory_xact_lock(727001);
		DO $$
		BEGIN
			IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'rls_test_user') THEN
				CREATE ROLE rls_test_user NOSUPERUSER NOBYPASSRLS LOGIN;
			END IF;
		END $$;
		GRANT ALL ON ALL TABLES IN SCHEMA public TO rls_test_user;
		GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO rls_test_user;
	`).Error)
}

// Tenant isolation must hold for the new ledger and EWA tables too: inside
// org B's scope, an unfiltered read must see none of org A's rows.
func TestEWAAdvances_AreTenantIsolated(t *testing.T) {
	skipIfNoDB(t)
	orgA, employeeA := seedWorker(t, money.FromNaira(300_000))
	orgB, _ := seedWorker(t, money.FromNaira(300_000))
	svc := newTestEWA()

	_, _, err := svc.RequestAdvance(
		context.Background(), orgA, employeeA, money.FromNaira(1_000), "iso-1", "127.0.0.1")
	require.NoError(t, err)

	setupRLSTestRole(t)

	require.NoError(t, models.WithOrgScope(context.Background(), orgB, func(tx *gorm.DB) error {
		// Pivot off the superuser connection for the duration of this tx.
		if err := tx.Exec("SET LOCAL ROLE rls_test_user").Error; err != nil {
			return err
		}

		var advances []models.EWAAdvance
		if err := tx.Find(&advances).Error; err != nil {
			return err
		}
		assert.Empty(t, advances, "org B must not see org A's advances")

		var entries []models.LedgerEntry
		if err := tx.Find(&entries).Error; err != nil {
			return err
		}
		assert.Empty(t, entries, "org B must not see org A's ledger entries")

		var accounts []models.LedgerAccount
		if err := tx.Find(&accounts).Error; err != nil {
			return err
		}
		assert.Empty(t, accounts, "org B must not see org A's ledger accounts")
		return nil
	}))
}

// The mirror assertion: within its own scope, org A must still see its own
// rows through the non-superuser role. A policy that hides everything from
// everyone is not isolation, it is an outage.
func TestEWAAdvances_OwnScopeStillReadable(t *testing.T) {
	skipIfNoDB(t)
	orgA, employeeA := seedWorker(t, money.FromNaira(300_000))
	svc := newTestEWA()

	_, _, err := svc.RequestAdvance(
		context.Background(), orgA, employeeA, money.FromNaira(1_000), "iso-2", "127.0.0.1")
	require.NoError(t, err)

	setupRLSTestRole(t)

	require.NoError(t, models.WithOrgScope(context.Background(), orgA, func(tx *gorm.DB) error {
		if err := tx.Exec("SET LOCAL ROLE rls_test_user").Error; err != nil {
			return err
		}

		var advances []models.EWAAdvance
		if err := tx.Find(&advances).Error; err != nil {
			return err
		}
		assert.Len(t, advances, 1, "org A must see exactly its own advance")

		var entries []models.LedgerEntry
		if err := tx.Find(&entries).Error; err != nil {
			return err
		}
		assert.Len(t, entries, 2, "org A must see both sides of its own posting")
		return nil
	}))
}

// setProtectedPayday records a worker-set floor.
func setProtectedPayday(t *testing.T, orgID, employeeID string, protect money.Kobo) {
	t.Helper()
	require.NoError(t, models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
		return tx.Save(&models.EWAWorkerPreference{
			OrganizationID:       orgID,
			EmployeeID:           employeeID,
			ProtectedPaydayMinor: int64(protect),
		}).Error
	}))
}

// A worker's own floor must cap access even when policy and tier would allow
// more. This is the one guardrail whose legitimacy does not depend on the
// dependency model being correct, so it must be the one that binds hardest.
func TestEligibility_WorkerFloorCapsAvailable(t *testing.T) {
	skipIfNoDB(t)
	salary := money.FromNaira(300_000)
	orgID, employeeID := seedWorker(t, salary)
	svc := newTestEWA()

	// Late in the month, so accrual is well above the ₦10,000 the floor
	// leaves spendable. On the first few working days of a month the
	// policy cap alone is already below ₦10,000, the floor has nothing to
	// reduce, and the "must reduce available" assertion failed for reasons
	// unrelated to the floor.
	now := time.Now()
	asOf := time.Date(now.Year(), now.Month(), 25, 12, 0, 0, 0, now.Location())

	before, err := svc.GetEligibility(context.Background(), orgID, employeeID, asOf)
	require.NoError(t, err)
	require.Greater(t, int64(before.Available), int64(money.FromNaira(10_000)),
		"test setup needs more headroom than the floor leaves")

	// Ask to protect nearly the whole salary, leaving only N10,000 spendable.
	setProtectedPayday(t, orgID, employeeID, money.FromNaira(290_000))

	after, err := svc.GetEligibility(context.Background(), orgID, employeeID, asOf)
	require.NoError(t, err)

	assert.Equal(t, money.FromNaira(290_000), after.ProtectedPayday)
	assert.LessOrEqual(t, int64(after.Available), int64(money.FromNaira(10_000)),
		"the worker's floor must bind even though the policy cap is higher")
	assert.Less(t, int64(after.Available), int64(before.Available),
		"setting a floor must reduce available, not merely be recorded")
}

// The UK evidence is that users grasp "money available now" but are surprised by
// the smaller paycheck. Both numbers must be present and internally consistent.
func TestEligibility_ProjectsThePaycheckConsequence(t *testing.T) {
	skipIfNoDB(t)
	salary := money.FromNaira(300_000)
	orgID, employeeID := seedWorker(t, salary)
	svc := newTestEWA()

	el, err := svc.GetEligibility(context.Background(), orgID, employeeID, testNow())
	require.NoError(t, err)

	// Nothing drawn yet, so the projected payday is the whole salary.
	assert.Equal(t, salary, el.ProjectedPayday)

	// Drawing the full allowance must reduce payday by exactly that allowance.
	expected, err := el.ProjectedPayday.Sub(el.Available)
	require.NoError(t, err)
	assert.Equal(t, expected, el.ProjectedPaydayIfMaxDrawn,
		"worst-case payday must equal payday minus everything still drawable")
	assert.Less(t, int64(el.ProjectedPaydayIfMaxDrawn), int64(el.ProjectedPayday))
}

// After a DISBURSED draw, the projected payday must fall by the drawn amount —
// the number the worker is most likely to be surprised by has to stay truthful.
// (An approved-but-undisbursed draw must NOT move this number — see
// TestEligibility_ProjectedPaydayExcludesUndisbursedAdvances below, and the
// comment on outstandingTx.)
func TestEligibility_ProjectedPaydayFallsAfterDrawing(t *testing.T) {
	skipIfNoDB(t)
	salary := money.FromNaira(300_000)
	orgID, employeeID := seedWorker(t, salary)
	svc := newTestEWA()

	drawn := money.FromNaira(5_000)
	advance, _, err := svc.RequestAdvance(
		context.Background(), orgID, employeeID, drawn, "proj-1", "127.0.0.1")
	require.NoError(t, err)
	markDisbursed(t, orgID, advance.ID)

	el, err := svc.GetEligibility(context.Background(), orgID, employeeID, testNow())
	require.NoError(t, err)

	expected, err := salary.Sub(drawn)
	require.NoError(t, err)
	assert.Equal(t, expected, el.ProjectedPayday,
		"projected payday must reflect what has already been disbursed")
}

// Codex review on PR #4: an approved-but-undisbursed advance is cancelled by
// settlement, not deducted (see SettleAdvancesForPayrollItem). The payday
// projection must reflect that — counting it as a deduction would show the
// worker a smaller number than payroll will actually pay.
func TestEligibility_ProjectedPaydayExcludesUndisbursedAdvances(t *testing.T) {
	skipIfNoDB(t)
	salary := money.FromNaira(300_000)
	orgID, employeeID := seedWorker(t, salary)
	svc := newTestEWA()

	drawn := money.FromNaira(5_000)
	advance, _, err := svc.RequestAdvance(
		context.Background(), orgID, employeeID, drawn, "proj-undisbursed", "127.0.0.1")
	require.NoError(t, err)
	require.Equal(t, models.AdvanceApproved, advance.Status, "left undisbursed on purpose")

	el, err := svc.GetEligibility(context.Background(), orgID, employeeID, testNow())
	require.NoError(t, err)

	assert.Equal(t, salary, el.ProjectedPayday,
		"an undisbursed advance must not reduce the payday projection — it will be cancelled, not deducted")

	// But it must still count against this period's allowance: it is a
	// committed draw even though it has not moved money yet.
	assert.Equal(t, drawn, el.Outstanding,
		"an approved advance must still shrink the available cap")
}

// Once disbursed, the same advance DOES belong in the projection, because
// settlement will actually deduct it.
func TestEligibility_ProjectedPaydayIncludesDisbursedAdvances(t *testing.T) {
	skipIfNoDB(t)
	salary := money.FromNaira(300_000)
	orgID, employeeID := seedWorker(t, salary)
	svc := newTestEWA()

	drawn := money.FromNaira(5_000)
	advance, _, err := svc.RequestAdvance(
		context.Background(), orgID, employeeID, drawn, "proj-disbursed", "127.0.0.1")
	require.NoError(t, err)
	markDisbursed(t, orgID, advance.ID)

	el, err := svc.GetEligibility(context.Background(), orgID, employeeID, testNow())
	require.NoError(t, err)

	expected, err := salary.Sub(drawn)
	require.NoError(t, err)
	assert.Equal(t, expected, el.ProjectedPayday,
		"a disbursed advance must reduce the payday projection")
}

// --- Worker-set floor: SetProtectedPayday ------------------------------------

func TestSetProtectedPayday_RaisingIsImmediate(t *testing.T) {
	skipIfNoDB(t)
	orgID, employeeID := seedWorker(t, money.FromNaira(300_000))
	svc := newTestEWA()

	pref, err := svc.SetProtectedPayday(
		context.Background(), orgID, employeeID, money.FromNaira(50_000), time.Now())
	require.NoError(t, err)
	assert.Equal(t, money.FromNaira(50_000), pref.ProtectedPayday())

	// Raise again immediately — must not be rate-limited, even though
	// LastChangedAt was just set by the previous call. The rate limit only
	// ever gates a LOWERING attempt; raising is never blocked by it.
	pref, err = svc.SetProtectedPayday(
		context.Background(), orgID, employeeID, money.FromNaira(100_000), time.Now())
	require.NoError(t, err)
	assert.Equal(t, money.FromNaira(100_000), pref.ProtectedPayday())
}

// The mechanism only works if lowering can't be done in the moment of
// temptation. Without this test the rate limit could silently regress to a
// no-op and the floor would be decorative.
//
// This also covers the case that matters most: the limit must bind on the
// FIRST lowering after a raise, not only a second-or-later one. Gating on
// "last time it was lowered" rather than "last time it changed at all" would
// leave exactly this sequence unprotected, since there would be no prior
// lowering to compare against.
func TestSetProtectedPayday_LoweringIsRateLimited(t *testing.T) {
	skipIfNoDB(t)
	orgID, employeeID := seedWorker(t, money.FromNaira(300_000))
	svc := newTestEWA()
	now := time.Now()

	_, err := svc.SetProtectedPayday(context.Background(), orgID, employeeID, money.FromNaira(100_000), now)
	require.NoError(t, err)

	// Immediately try to lower it — must be refused, even though this is the
	// FIRST lowering attempt ever for this worker.
	_, err = svc.SetProtectedPayday(context.Background(), orgID, employeeID, money.FromNaira(10_000), now)
	require.ErrorIs(t, err, ErrFloorLoweringRateLimited)

	// After the org's cooling-off window has elapsed, lowering succeeds.
	policy := models.DefaultEWAPolicy(orgID, money.NGN)
	later := now.Add(time.Duration(policy.CoolingOffHours)*time.Hour + time.Minute)
	pref, err := svc.SetProtectedPayday(context.Background(), orgID, employeeID, money.FromNaira(10_000), later)
	require.NoError(t, err)
	assert.Equal(t, money.FromNaira(10_000), pref.ProtectedPayday())
	require.NotNil(t, pref.LastChangedAt)
}

// A lowering, once allowed through, resets the clock: a worker cannot lower
// the floor, wait out the cooldown, then chain a second lowering immediately.
func TestSetProtectedPayday_ConsecutiveLoweringsAreEachRateLimited(t *testing.T) {
	skipIfNoDB(t)
	orgID, employeeID := seedWorker(t, money.FromNaira(300_000))
	svc := newTestEWA()
	policy := models.DefaultEWAPolicy(orgID, money.NGN)
	cooldown := time.Duration(policy.CoolingOffHours) * time.Hour

	t0 := time.Now()
	_, err := svc.SetProtectedPayday(context.Background(), orgID, employeeID, money.FromNaira(100_000), t0)
	require.NoError(t, err)

	t1 := t0.Add(cooldown + time.Minute)
	_, err = svc.SetProtectedPayday(context.Background(), orgID, employeeID, money.FromNaira(50_000), t1)
	require.NoError(t, err, "first lowering after cooldown must succeed")

	_, err = svc.SetProtectedPayday(context.Background(), orgID, employeeID, money.FromNaira(10_000), t1.Add(time.Minute))
	require.ErrorIs(t, err, ErrFloorLoweringRateLimited,
		"each lowering must reset the cooling-off clock")
}

// --- Disbursement primitives: models.MarkSubmittedToProvider / ConfirmDisbursed / CancelAdvance ---

func TestMarkSubmittedToProvider_RecordsReferenceWithoutTransitioning(t *testing.T) {
	skipIfNoDB(t)
	orgID, employeeID := seedWorker(t, money.FromNaira(300_000))
	svc := newTestEWA()

	advance, _, err := svc.RequestAdvance(
		context.Background(), orgID, employeeID, money.FromNaira(5_000), "submit-1", "127.0.0.1")
	require.NoError(t, err)
	require.Equal(t, models.AdvanceApproved, advance.Status)

	ref := "MNFY-REF-" + uuid.New().String()[:8]
	require.NoError(t, models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
		return models.MarkSubmittedToProvider(tx, advance.ID, "monnify", ref)
	}))

	var reloaded models.EWAAdvance
	require.NoError(t, models.DB.First(&reloaded, "id = ?", advance.ID).Error)
	assert.Equal(t, models.AdvanceApproved, reloaded.Status,
		"acceptance by a provider must not itself confirm disbursement")
	require.NotNil(t, reloaded.ProviderName)
	require.NotNil(t, reloaded.ProviderReference)
	assert.Equal(t, "monnify", *reloaded.ProviderName)
	assert.Equal(t, ref, *reloaded.ProviderReference)
}

// A second submission attempt for an advance that already has a provider
// reference must be refused — this is the guard that makes it safe for the
// disbursement worker to be invoked twice for the same advance (retry, or a
// race between two workers) without risking a double transfer.
func TestMarkSubmittedToProvider_RefusesDoubleSubmission(t *testing.T) {
	skipIfNoDB(t)
	orgID, employeeID := seedWorker(t, money.FromNaira(300_000))
	svc := newTestEWA()

	advance, _, err := svc.RequestAdvance(
		context.Background(), orgID, employeeID, money.FromNaira(5_000), "submit-2", "127.0.0.1")
	require.NoError(t, err)

	ref := "MNFY-REF-" + uuid.New().String()[:8]
	require.NoError(t, models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
		return models.MarkSubmittedToProvider(tx, advance.ID, "monnify", ref)
	}))

	err = models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
		return models.MarkSubmittedToProvider(tx, advance.ID, "monnify", ref+"-RETRY")
	})
	require.ErrorIs(t, err, models.ErrAdvanceAlreadySubmitted)

	// The original reference must be untouched by the refused second attempt.
	var reloaded models.EWAAdvance
	require.NoError(t, models.DB.First(&reloaded, "id = ?", advance.ID).Error)
	require.NotNil(t, reloaded.ProviderReference)
	assert.Equal(t, ref, *reloaded.ProviderReference)
}

func TestConfirmDisbursed_TransitionsApprovedToDisbursed(t *testing.T) {
	skipIfNoDB(t)
	orgID, employeeID := seedWorker(t, money.FromNaira(300_000))
	svc := newTestEWA()

	advance, _, err := svc.RequestAdvance(
		context.Background(), orgID, employeeID, money.FromNaira(5_000), "confirm-1", "127.0.0.1")
	require.NoError(t, err)

	require.NoError(t, models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
		return models.ConfirmDisbursed(tx, advance)
	}))

	var reloaded models.EWAAdvance
	require.NoError(t, models.DB.First(&reloaded, "id = ?", advance.ID).Error)
	assert.Equal(t, models.AdvanceDisbursed, reloaded.Status)
	require.NotNil(t, reloaded.DisbursedAt)
}

// A provider that accepts a transfer and then reports failure must have its
// receivable reversed exactly as if it had never been disbursed at all — cash
// never left, so the worker owes nothing and the org's committed cash comes
// back onto the books.
func TestCancelAdvance_ReversesReceivableAfterProviderRejection(t *testing.T) {
	skipIfNoDB(t)
	orgID, employeeID := seedWorker(t, money.FromNaira(300_000))
	svc := newTestEWA()

	drawn := money.FromNaira(5_000)
	advance, _, err := svc.RequestAdvance(
		context.Background(), orgID, employeeID, drawn, "cancel-1", "127.0.0.1")
	require.NoError(t, err)

	require.NoError(t, models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
		recv, err := models.EnsureAccount(tx, orgID, employeeID, models.AccountAdvanceReceivable, money.NGN)
		require.NoError(t, err)
		bal, err := models.AccountBalance(tx, recv.ID)
		require.NoError(t, err)
		assert.Equal(t, ngnMoney(5_000), bal, "sanity check: the advance is on the books before cancellation")
		return nil
	}))

	require.NoError(t, models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
		return models.CancelAdvance(tx, advance, models.AdvanceApproved, "provider_rejected: bad account")
	}))

	var reloaded models.EWAAdvance
	require.NoError(t, models.DB.First(&reloaded, "id = ?", advance.ID).Error)
	assert.Equal(t, models.AdvanceCancelled, reloaded.Status)
	assert.Equal(t, "provider_rejected: bad account", reloaded.DeclineReason)

	require.NoError(t, models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
		recv, err := models.EnsureAccount(tx, orgID, employeeID, models.AccountAdvanceReceivable, money.NGN)
		require.NoError(t, err)
		bal, err := models.AccountBalance(tx, recv.ID)
		require.NoError(t, err)
		assert.Equal(t, ngnMoney(0), bal, "the receivable must be fully reversed after cancellation")
		return nil
	}))
}

// A stale-status cancellation attempt (e.g. the advance was already settled by
// a concurrent payroll run) must be reported as ErrStaleStatus, not silently
// succeed or silently fail — callers depend on being able to tell the
// difference between "someone else handled it" and "nothing happened".
func TestCancelAdvance_StaleStatusIsReported(t *testing.T) {
	skipIfNoDB(t)
	orgID, employeeID := seedWorker(t, money.FromNaira(300_000))
	svc := newTestEWA()

	advance, _, err := svc.RequestAdvance(
		context.Background(), orgID, employeeID, money.FromNaira(5_000), "cancel-2", "127.0.0.1")
	require.NoError(t, err)
	markDisbursed(t, orgID, advance.ID) // moves it to Disbursed, out of Approved

	err = models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
		return models.CancelAdvance(tx, advance, models.AdvanceApproved, "provider_rejected: too late")
	})
	require.ErrorIs(t, err, models.ErrStaleStatus)
}
