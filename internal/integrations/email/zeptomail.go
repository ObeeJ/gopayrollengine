// Package email sends plain-text account emails through ZeptoMail (Zoho).
//
// Verification note: the address and the "Zoho-enczapikey" authorization were
// checked against Zoho's public docs; no live send has been made yet. Confirm
// one real email in staging before relying on it for sign-ups.
package email

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
	"time"
)

const (
	defaultBaseURL = "https://api.zeptomail.com"
	httpTimeout    = 10 * time.Second
	maxRespBytes   = 64 << 10
	fromName       = "Haytcharr"
)

// ErrNotConfigured is returned by FromEnv when no credentials are set.
var ErrNotConfigured = errors.New("email: ZEPTOMAIL_TOKEN and MAIL_FROM are not set")

// Client sends email through the gateway.
type Client struct {
	token, from, baseURL string
	http                 *http.Client
}

// New builds a client. baseURL may be empty (production default).
func New(token, from, baseURL string) *Client {
	if baseURL == "" {
		baseURL = defaultBaseURL
	}
	// The dashboard shows the token with its scheme; accept it either way.
	token = strings.TrimSpace(strings.TrimPrefix(strings.TrimSpace(token), "Zoho-enczapikey"))
	return &Client{token: token, from: from, baseURL: strings.TrimRight(baseURL, "/"),
		http: &http.Client{Timeout: httpTimeout}}
}

// FromEnv builds a client from ZEPTOMAIL_TOKEN, MAIL_FROM and the optional
// ZEPTOMAIL_BASE_URL, or returns ErrNotConfigured.
func FromEnv() (*Client, error) {
	token, from := os.Getenv("ZEPTOMAIL_TOKEN"), os.Getenv("MAIL_FROM")
	if token == "" || from == "" {
		return nil, ErrNotConfigured
	}
	return New(token, from, os.Getenv("ZEPTOMAIL_BASE_URL")), nil
}

// SendEmail delivers a plain-text message. The returned error never contains
// the recipient, the message or the token.
func (c *Client) SendEmail(ctx context.Context, to, subject, text string) error {
	body, err := json.Marshal(map[string]any{
		"from":     map[string]string{"address": c.from, "name": fromName},
		"to":       []any{map[string]any{"email_address": map[string]string{"address": to}}},
		"subject":  subject,
		"textbody": text,
	})
	if err != nil {
		return fmt.Errorf("email: encode request: %w", err)
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.baseURL+"/v1.1/email", bytes.NewReader(body))
	if err != nil {
		return errors.New("email: build request")
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "application/json")
	req.Header.Set("Authorization", "Zoho-enczapikey "+c.token)

	resp, err := c.http.Do(req)
	if err != nil {
		return errors.New("email: gateway unreachable")
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		var out struct {
			Error struct {
				Code string `json:"code"`
			} `json:"error"`
		}
		raw, _ := io.ReadAll(io.LimitReader(resp.Body, maxRespBytes))
		_ = json.Unmarshal(raw, &out)
		return fmt.Errorf("email: gateway answered %d (code %.20q)", resp.StatusCode, out.Error.Code)
	}
	return nil
}
