package handlers

import (
	"errors"
	"net/http"
	"strconv"
	"time"

	"go-payroll-engine/internal/api/middleware"
	"go-payroll-engine/internal/services"
	"go-payroll-engine/pkg/money"

	"github.com/gin-gonic/gin"
)

// maxQuoteKobo caps quotes at ₦1 trillion so absurd input is a 400, not an overflow 500.
const maxQuoteKobo = 100_000_000_000_000

// BillingHandler — read-only: what Prometheus charges and what this org owes.
type BillingHandler struct{ svc *services.BillingService }

func NewBillingHandler(svc *services.BillingService) *BillingHandler {
	return &BillingHandler{svc: svc}
}

// Pricing — GET /api/v1/billing/pricing. The published rate card + mutual-benefit incentives.
func (h *BillingHandler) Pricing(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{
		"payroll_tiers":            h.svc.Tiers,
		"advance_facilitation_bps": services.AdvanceFacilitationBps,
		"early_funding_rebate_bps": services.EarlyFundingRebateBps,
		"partner_commission_bps":   services.PartnerCommissionBps,
		"transfer_fees":            "absorbed",
		"worker_fees":              "none",
		"billing_period":           "calendar month, Africa/Lagos",
	})
}

// Statement — GET /api/v1/billing/statement?month=2026-11 (default: this month).
func (h *BillingHandler) Statement(c *gin.Context) {
	orgID := middleware.OrgID(c)
	st, err := h.svc.Statement(c.Request.Context(), orgID, c.Query("month"), time.Now())
	if err != nil {
		if errors.Is(err, services.ErrInvalidMonth) {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}
		middleware.Logger.Error("billing statement failed", "org_id", orgID, "error", err.Error())
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to load billing statement"})
		return
	}
	c.JSON(http.StatusOK, st)
}

// Quote — GET /api/v1/billing/quote?amount_kobo=... Prices one payroll before it is sent.
func (h *BillingHandler) Quote(c *gin.Context) {
	amount, err := strconv.ParseInt(c.Query("amount_kobo"), 10, 64)
	if err != nil || amount < 0 || amount > maxQuoteKobo {
		c.JSON(http.StatusBadRequest, gin.H{"error": "amount_kobo must be a whole number between 0 and 100000000000000 (₦1 trillion)"})
		return
	}
	orgID := middleware.OrgID(c)
	q, err := h.svc.Quote(c.Request.Context(), orgID, money.Kobo(amount), time.Now())
	if err != nil {
		middleware.Logger.Error("billing quote failed", "org_id", orgID, "error", err.Error())
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to price this payroll"})
		return
	}
	c.JSON(http.StatusOK, q)
}
