package handlers

import (
	"net/http"
	"strconv"

	"go-payroll-engine/internal/api/middleware"
	"go-payroll-engine/internal/services"
	"go-payroll-engine/pkg/money"

	"github.com/gin-gonic/gin"
)

type MoatHandler struct {
	EWA *services.EWAService
}

func NewMoatHandler(ewa *services.EWAService) *MoatHandler {
	return &MoatHandler{EWA: ewa}
}

// GetLegalPosture — GET /api/v1/legal-posture. Evaluates the employer's live
// regulatory shield across Nigerian Labour Act s.5, FCCPC, CBN/BOFIA, and NDPA 2023.
func (h *MoatHandler) GetLegalPosture(c *gin.Context) {
	orgID := middleware.OrgID(c)
	posture, err := services.EvaluateLegalPosture(c.Request.Context(), orgID, h.EWA)
	if err != nil {
		middleware.Logger.Error("legal posture check failed", "org_id", orgID, "error", err.Error())
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to evaluate legal posture"})
		return
	}
	c.JSON(http.StatusOK, posture)
}

// PublicCalculator — GET /api/v1/public/calculator?staff=25&salary_naira=70000.
// Zero-signup grassroots wedge: compares Haytcharr's 0.90% pre-funded rate against
// per-seat SaaS, computes Nigeria Tax Act PAYE, and shows 15% ward partner earnings.
func (h *MoatHandler) PublicCalculator(c *gin.Context) {
	staff, err := strconv.Atoi(c.DefaultQuery("staff", "25"))
	if err != nil || staff < 1 || staff > 10_000 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "staff must be between 1 and 10000"})
		return
	}
	salaryNaira, err := strconv.ParseInt(c.DefaultQuery("salary_naira", "70000"), 10, 64)
	if err != nil || salaryNaira < 1_000 || salaryNaira > 100_000_000 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "salary_naira must be between 1000 and 100000000"})
		return
	}
	res, err := services.CompareGrassrootsSME(staff, money.FromNaira(salaryNaira))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid calculation inputs"})
		return
	}
	c.JSON(http.StatusOK, res)
}
