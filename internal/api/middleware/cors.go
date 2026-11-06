package middleware

import (
	"log/slog"
	"net/http"
	"os"
	"strings"

	"github.com/gin-gonic/gin"
)

// CORS lets a browser app on a different origin (the Next.js dashboard) call
// this API directly. It is deny-by-default: nothing is allowed unless the
// origin appears, exactly, in CORS_ALLOWED_ORIGINS (comma-separated, e.g.
// "http://localhost:4041,https://app.example.com"). There is no wildcard and
// no credentials/cookies mode — callers authenticate with a bearer token in
// the Authorization header, so a stray origin can't ride on a logged-in
// browser session.
func CORS() gin.HandlerFunc {
	return corsFor(parseOrigins(os.Getenv("CORS_ALLOWED_ORIGINS")))
}

func parseOrigins(raw string) map[string]bool {
	allowed := map[string]bool{}
	for o := range strings.SplitSeq(raw, ",") {
		o = strings.TrimRight(strings.TrimSpace(o), "/")
		if o == "" {
			continue
		}
		if o == "*" || !strings.Contains(o, "://") {
			// Wildcards and bare hostnames can never match a browser Origin: say so loudly.
			slog.Warn("CORS_ALLOWED_ORIGINS entry ignored (use full origins like http://localhost:4041)", "entry", o)
			continue
		}
		allowed[o] = true
	}
	return allowed
}

func corsFor(allowed map[string]bool) gin.HandlerFunc {
	return func(c *gin.Context) {
		origin := c.GetHeader("Origin")
		if origin == "" {
			c.Next()
			return
		}
		// The answer depends on the Origin header, so caches must key on it.
		c.Writer.Header().Add("Vary", "Origin")
		if !allowed[origin] {
			// Not an allowed origin: add no CORS headers, so the browser blocks
			// the response. A preflight from a stranger is refused outright.
			if c.Request.Method == http.MethodOptions {
				c.AbortWithStatus(http.StatusForbidden)
				return
			}
			c.Next()
			return
		}
		h := c.Writer.Header()
		h.Set("Access-Control-Allow-Origin", origin)
		h.Set("Access-Control-Expose-Headers", "Retry-After, X-Request-ID")
		if c.Request.Method == http.MethodOptions && c.GetHeader("Access-Control-Request-Method") != "" {
			h.Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
			h.Set("Access-Control-Allow-Headers", "Authorization, Content-Type, Idempotency-Key")
			h.Set("Access-Control-Max-Age", "600")
			c.AbortWithStatus(http.StatusNoContent)
			return
		}
		c.Next()
	}
}
