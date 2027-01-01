package email

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestSendEmail_RequestShape(t *testing.T) {
	var got map[string]any
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		assert.Equal(t, "POST /v1.1/email", r.Method+" "+r.URL.Path)
		assert.Equal(t, "Zoho-enczapikey secret", r.Header.Get("Authorization"))
		assert.NoError(t, json.NewDecoder(r.Body).Decode(&got))
		w.WriteHeader(http.StatusCreated)
	}))
	defer srv.Close()
	// The token works with or without the scheme the dashboard prints.
	for _, token := range []string{"secret", "Zoho-enczapikey secret"} {
		require.NoError(t, New(token, "hi@haytcharr.test", srv.URL).SendEmail(context.Background(), "ada@example.com", "Hello", "Body"))
	}
	to := got["to"].([]any)[0].(map[string]any)["email_address"].(map[string]any)
	assert.Equal(t, "ada@example.com", to["address"])
	assert.Equal(t, "Body", got["textbody"])
	assert.Equal(t, "hi@haytcharr.test", got["from"].(map[string]any)["address"])
}

func TestSendEmail_ErrorsLeakNothing(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusUnauthorized)
		_, _ = w.Write([]byte(`{"error":{"code":"TM_4001","message":"bad ada@example.com"}}`))
	}))
	defer srv.Close()
	err := New("secret", "hi@haytcharr.test", srv.URL).SendEmail(context.Background(), "ada@example.com", "s", "code 123456")
	require.Error(t, err)
	assert.Contains(t, err.Error(), "TM_4001")
	for _, private := range []string{"ada@", "123456", "secret"} {
		assert.NotContains(t, err.Error(), private)
	}
}

func TestFromEnv_NeedsBoth(t *testing.T) {
	t.Setenv("ZEPTOMAIL_TOKEN", "x")
	t.Setenv("MAIL_FROM", "")
	_, err := FromEnv()
	assert.ErrorIs(t, err, ErrNotConfigured)
}
