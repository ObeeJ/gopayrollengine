package middleware

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
)

func corsRouter(origins string) *gin.Engine {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.Use(corsFor(parseOrigins(origins)))
	r.POST("/x", func(c *gin.Context) { c.String(http.StatusOK, "ok") })
	return r
}

func do(r *gin.Engine, method, origin string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(method, "/x", nil)
	if origin != "" {
		req.Header.Set("Origin", origin)
	}
	if method == http.MethodOptions {
		req.Header.Set("Access-Control-Request-Method", "POST") // a real preflight carries this
	}
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	return w
}

func TestCORSAllowedOrigin(t *testing.T) {
	r := corsRouter("http://localhost:4041/, https://app.example.com")
	w := do(r, http.MethodPost, "http://localhost:4041")
	if got := w.Header().Get("Access-Control-Allow-Origin"); got != "http://localhost:4041" {
		t.Fatalf("allowed origin not echoed, got %q", got)
	}
	if w.Code != http.StatusOK {
		t.Fatalf("status = %d", w.Code)
	}
}

func TestCORSPreflightAllowed(t *testing.T) {
	r := corsRouter("http://localhost:4041")
	w := do(r, http.MethodOptions, "http://localhost:4041")
	if w.Code != http.StatusNoContent {
		t.Fatalf("preflight status = %d, want 204", w.Code)
	}
	if w.Header().Get("Access-Control-Allow-Headers") == "" {
		t.Fatal("preflight missing Allow-Headers")
	}
}

func TestCORSUnknownOriginGetsNoHeaders(t *testing.T) {
	r := corsRouter("http://localhost:4041")
	w := do(r, http.MethodPost, "https://evil.example")
	if w.Header().Get("Access-Control-Allow-Origin") != "" {
		t.Fatal("stranger origin must not receive an Allow-Origin header")
	}
	if p := do(r, http.MethodOptions, "https://evil.example"); p.Code != http.StatusForbidden {
		t.Fatalf("stranger preflight = %d, want 403", p.Code)
	}
}

func TestCORSDisabledByDefault(t *testing.T) {
	r := corsRouter("")
	if w := do(r, http.MethodPost, "http://localhost:4041"); w.Header().Get("Access-Control-Allow-Origin") != "" {
		t.Fatal("no configured origins means no CORS headers")
	}
}

func TestCORSWildcardIsIgnored(t *testing.T) {
	r := corsRouter("*")
	if w := do(r, http.MethodPost, "https://anything.example"); w.Header().Get("Access-Control-Allow-Origin") != "" {
		t.Fatal("'*' must never be honoured")
	}
}

func TestCORSNoOriginPassesThrough(t *testing.T) {
	r := corsRouter("http://localhost:4041")
	if w := do(r, http.MethodPost, ""); w.Code != http.StatusOK {
		t.Fatalf("same-origin/non-browser call blocked: %d", w.Code)
	}
}

func TestCORSVaryOnEveryOriginAwareAnswer(t *testing.T) {
	r := corsRouter("http://localhost:4041")
	for _, c := range []struct{ method, origin string }{
		{http.MethodPost, "http://localhost:4041"},
		{http.MethodPost, "https://evil.example"},
		{http.MethodOptions, "http://localhost:4041"},
		{http.MethodOptions, "https://evil.example"},
	} {
		if v := do(r, c.method, c.origin).Header().Get("Vary"); v != "Origin" {
			t.Errorf("%s from %s: Vary = %q, want Origin", c.method, c.origin, v)
		}
	}
}

func TestCORSIgnoresWildcardAndBareHostnames(t *testing.T) {
	got := parseOrigins("*, localhost:4041, http://ok.example")
	if len(got) != 1 || !got["http://ok.example"] {
		t.Fatalf("only the full origin should survive, got %v", got)
	}
}

func TestCORSPlainOptionsIsNotTreatedAsPreflight(t *testing.T) {
	r := corsRouter("http://localhost:4041")
	req := httptest.NewRequest(http.MethodOptions, "/x", nil)
	req.Header.Set("Origin", "http://localhost:4041")
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	if w.Code == http.StatusNoContent {
		t.Fatal("an OPTIONS without Access-Control-Request-Method must not be answered as a preflight")
	}
}
