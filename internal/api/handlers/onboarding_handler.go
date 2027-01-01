package handlers

import (
	"errors"
	"net/http"

	"go-payroll-engine/internal/api/middleware"
	"go-payroll-engine/internal/models"
	"go-payroll-engine/internal/services"

	"github.com/gin-gonic/gin"
)

// OnboardingHandler — a business telling us who it is (KYB).
type OnboardingHandler struct {
	Verification *services.BusinessVerificationService
}

// Status handles GET /onboarding/ — any employer role. An admin whose details
// were sent back also gets them in full, so they fix one answer, not all six.
func (h *OnboardingHandler) Status(c *gin.Context) {
	org, v, err := h.Verification.Get(c.Request.Context(), middleware.OrgID(c))
	if err != nil {
		middleware.Logger.Error("onboarding status failed", "error", err.Error())
		c.JSON(http.StatusInternalServerError, gin.H{"error": "internal error"})
		return
	}
	out := gin.H{"status": org.VerificationStatus, "business_name": org.Name}
	if v != nil && org.VerificationStatus == models.VerificationRejected {
		out["review_note"] = v.ReviewNote
		if middleware.Role(c) == models.EmployerRoleAdmin {
			out["details"] = gin.H{
				"legal_name": v.LegalName, "registration_type": v.RegistrationType,
				"registration_number": v.RegistrationNumber, "address": v.Address.String(),
				"owner_name": v.OwnerName.String(), "owner_phone": v.OwnerPhone.String(),
			}
		}
	}
	c.JSON(http.StatusOK, out)
}

// Submit handles POST /onboarding/ — admin only.
func (h *OnboardingHandler) Submit(c *gin.Context) {
	var req struct {
		LegalName          string `json:"legal_name" binding:"required"`
		RegistrationType   string `json:"registration_type" binding:"required"`
		RegistrationNumber string `json:"registration_number"`
		Address            string `json:"address" binding:"required"`
		OwnerName          string `json:"owner_name" binding:"required"`
		OwnerPhone         string `json:"owner_phone" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		respondBindError(c, err)
		return
	}
	err := h.Verification.Submit(c.Request.Context(), middleware.OrgID(c), services.BusinessDetails(req), actorOf(c))
	switch {
	case err == nil:
		c.JSON(http.StatusAccepted, gin.H{"status": models.VerificationPending})
	case errors.Is(err, services.ErrInvalidVerification):
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
	case errors.Is(err, services.ErrVerificationNotOpen):
		c.JSON(http.StatusConflict, gin.H{"error": err.Error()})
	default:
		middleware.Logger.Error("onboarding submit failed", "error", err.Error())
		c.JSON(http.StatusInternalServerError, gin.H{"error": "internal error"})
	}
}
