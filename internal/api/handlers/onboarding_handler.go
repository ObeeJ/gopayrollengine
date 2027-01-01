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
	Users        *services.EmployerUserService
	Codes        *services.EmailCodeService
}

// SendEmailCode handles POST /onboarding/email-code — sends the code again.
func (h *OnboardingHandler) SendEmailCode(c *gin.Context) {
	u, err := h.Users.Get(c.Request.Context(), middleware.OrgID(c), middleware.UserID(c))
	if err == nil && u.EmailConfirmedAt == nil {
		err = sendEmailCode(c, h.Users, h.Codes, u)
	}
	switch {
	case err == nil:
		c.JSON(http.StatusAccepted, gin.H{"message": "check your email"})
	case errors.Is(err, services.ErrEmailRateLimited):
		c.JSON(http.StatusTooManyRequests, gin.H{"error": "wait a little before asking for another code"})
	case errors.Is(err, services.ErrEmailUnavailable):
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "we cannot send email right now"})
	case errors.Is(err, services.ErrEmployerUserNotFound):
		c.JSON(http.StatusForbidden, gin.H{"error": "sign in with your email first"})
	default:
		middleware.Logger.Error("email code failed", "error", err.Error())
		c.JSON(http.StatusInternalServerError, gin.H{"error": "internal error"})
	}
}

// ConfirmEmail handles POST /onboarding/confirm-email {code}.
func (h *OnboardingHandler) ConfirmEmail(c *gin.Context) {
	var req struct {
		Code string `json:"code" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		respondBindError(c, err)
		return
	}
	userID := middleware.UserID(c)
	ok := false
	var err error
	if userID != "" {
		ok, err = h.Codes.Verify(c.Request.Context(), userID, req.Code)
	}
	if err == nil && !ok {
		c.JSON(http.StatusBadRequest, gin.H{"error": "that code is wrong or has expired"})
		return
	}
	if err == nil {
		err = h.Users.ConfirmEmail(c.Request.Context(), middleware.OrgID(c), userID, c.ClientIP())
	}
	switch {
	case err == nil:
		c.JSON(http.StatusOK, gin.H{"email_confirmed": true})
	case errors.Is(err, services.ErrEmployerUserExists):
		// Safe to say: a correct code proved they read this inbox.
		c.JSON(http.StatusConflict, gin.H{"error": "this email already has an account; sign in to that one"})
	default:
		middleware.Logger.Error("confirm email failed", "error", err.Error())
		c.JSON(http.StatusInternalServerError, gin.H{"error": "internal error"})
	}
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
	out := gin.H{"status": org.VerificationStatus, "business_name": org.Name, "email_confirmed": true}
	// The shared organization login has no inbox to confirm.
	if userID := middleware.UserID(c); userID != "" {
		u, err := h.Users.Get(c.Request.Context(), org.ID, userID)
		if err != nil {
			middleware.Logger.Error("onboarding status failed", "error", err.Error())
			c.JSON(http.StatusInternalServerError, gin.H{"error": "internal error"})
			return
		}
		out["email"], out["email_confirmed"] = u.Email, u.EmailConfirmedAt != nil
	}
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
	err := h.Verification.Submit(c.Request.Context(), middleware.OrgID(c), middleware.UserID(c), services.BusinessDetails(req), actorOf(c))
	switch {
	case err == nil:
		c.JSON(http.StatusAccepted, gin.H{"status": models.VerificationPending})
	case errors.Is(err, services.ErrInvalidVerification):
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
	case errors.Is(err, services.ErrEmailNotConfirmed):
		c.JSON(http.StatusForbidden, gin.H{"error": err.Error(), "code": "email_unconfirmed"})
	case errors.Is(err, services.ErrVerificationNotOpen):
		c.JSON(http.StatusConflict, gin.H{"error": err.Error()})
	default:
		middleware.Logger.Error("onboarding submit failed", "error", err.Error())
		c.JSON(http.StatusInternalServerError, gin.H{"error": "internal error"})
	}
}
