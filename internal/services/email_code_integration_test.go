//go:build integration

package services

import (
	"context"
	"fmt"
	"testing"

	"go-payroll-engine/internal/workers"

	"github.com/google/uuid"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// One connection must not be able to use up an address's emails for the day.
func TestEmailCode_OneConnectionCannotStarveAnAddress(t *testing.T) {
	skipIfNoDB(t)
	workers.InitRedisClient()
	svc := NewEmailCodeService(workers.RDB, LogEmailSender{})
	email := uuid.NewString()[:8] + "@example.com"
	ask := func(ip string) error { return svc.Issue(context.Background(), uuid.NewString(), email, ip, false) }

	// Same /64, different addresses: one connection. A new account each time.
	sent := 0
	for i := range 40 {
		if err := ask(fmt.Sprintf("2001:db8:1:1::%x", i+1)); err == nil {
			sent++
		} else {
			require.ErrorIs(t, err, ErrEmailRateLimited)
		}
	}
	assert.Equal(t, maxEmailCodesDailyPerSource, sent)
	require.NoError(t, ask("102.89.1.1"), "the owner, elsewhere, still gets a code")

	// The address itself is still protected from being flooded.
	for i := range 40 {
		if ask(fmt.Sprintf("102.90.1.%d", i+1)) == nil {
			sent++
		}
	}
	assert.Equal(t, maxEmailCodesDaily, sent+1)
}

func TestSourceOf(t *testing.T) {
	assert.Equal(t, "102.89.1.1", sourceOf("102.89.1.1"))
	assert.Equal(t, "102.89.1.1", sourceOf("::ffff:102.89.1.1"))
	assert.Equal(t, sourceOf("2001:db8::1"), sourceOf("2001:db8::ffff"))
	assert.NotEqual(t, sourceOf("2001:db8::1"), sourceOf("2001:db8:0:1::1"))
}
