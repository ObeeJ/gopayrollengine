package handlers

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"go-payroll-engine/internal/services"

	"github.com/gin-gonic/gin"
)

func billingRouter() *gin.Engine {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	h := NewBillingHandler(services.NewBillingService())
	r.GET("/billing/pricing", h.Pricing)
	r.GET("/billing/quote", h.Quote)
	r.GET("/billing/statement", h.Statement)
	return r
}

func TestBillingPricingPublishesTheRateCard(t *testing.T) {
	w := httptest.NewRecorder()
	billingRouter().ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/billing/pricing", nil))
	if w.Code != http.StatusOK {
		t.Fatalf("status %d", w.Code)
	}
	body := w.Body.String()
	for _, want := range []string{`"rate_bps":120`, `"rate_bps":95`, `"rate_bps":75`, `"early_funding_rebate_bps":2500`, `"partner_commission_bps":1500`, `"transfer_fees":"absorbed"`, `"worker_fees":"none"`} {
		if !contains(body, want) {
			t.Errorf("rate card missing %s in %s", want, body)
		}
	}
}

// The quote must reject junk BEFORE touching the database, so no DB is needed here.
func TestBillingQuoteRejectsBadAmounts(t *testing.T) {
	for _, q := range []string{"", "?amount_kobo=", "?amount_kobo=abc", "?amount_kobo=-5", "?amount_kobo=1.5", "?amount_kobo=99999999999999999999", "?amount_kobo=9223372036854775807", "?amount_kobo=100000000000001"} {
		w := httptest.NewRecorder()
		billingRouter().ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/billing/quote"+q, nil))
		if w.Code != http.StatusBadRequest {
			t.Errorf("%q: status %d, want 400 (body %s)", q, w.Code, w.Body.String())
		}
	}
}

// A bad month is rejected before any database work, so no DB is needed here either.
func TestBillingStatementRejectsBadMonth(t *testing.T) {
	for _, q := range []string{"?month=nov", "?month=2026-13", "?month=2026-1-1", "?month=2026/11"} {
		w := httptest.NewRecorder()
		billingRouter().ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/billing/statement"+q, nil))
		if w.Code != http.StatusBadRequest {
			t.Errorf("%q: status %d, want 400 (body %s)", q, w.Code, w.Body.String())
		}
	}
}

func contains(s, sub string) bool {
	for i := 0; i+len(sub) <= len(s); i++ {
		if s[i:i+len(sub)] == sub {
			return true
		}
	}
	return false
}
