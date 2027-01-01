package middleware

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

// RequireVerifiedBusiness refuses the request until the organization has been
// verified. The code lets a client show "finish setting up" rather than a bare
// permission error. A failed lookup refuses too: never open on doubt.
func RequireVerifiedBusiness(isVerified func(orgID string) (bool, error)) gin.HandlerFunc {
	return func(c *gin.Context) {
		ok, err := isVerified(OrgID(c))
		if err != nil {
			Logger.Error("verification lookup failed", "org_id", OrgID(c), "error", err.Error())
			c.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{"error": "internal error"})
			return
		}
		if !ok {
			msg := "finish setting up your business to use this"
			if Role(c) == "employee" { // a worker can do nothing about it
				msg = "early pay is paused while we check your employer's account"
			}
			c.AbortWithStatusJSON(http.StatusForbidden, gin.H{
				"error": msg,
				"code":  "verification_required",
			})
			return
		}
		c.Next()
	}
}

// VerificationGate lets reads through and applies require to everything else.
func VerificationGate(require gin.HandlerFunc) gin.HandlerFunc {
	return func(c *gin.Context) {
		if c.Request.Method == http.MethodGet || c.Request.Method == http.MethodHead {
			c.Next()
			return
		}
		require(c)
	}
}
