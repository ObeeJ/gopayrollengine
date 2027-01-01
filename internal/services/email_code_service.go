package services

import (
	"context"
	"encoding/hex"
	"errors"
	"fmt"
	"log"
	"net/netip"
	"time"

	"go-payroll-engine/internal/models"

	"github.com/redis/go-redis/v9"
)

const (
	emailCodeTTL       = 15 * time.Minute
	emailCodeCooldown  = 60 * time.Second
	maxEmailCodesDaily = 20 // per address, whoever asks
	// Per address from one connection, so a stranger on one connection cannot
	// use up the address's emails and keep its owner from getting a code.
	maxEmailCodesDailyPerSource = 5
)

var (
	// ErrEmailUnavailable — no email gateway is configured.
	ErrEmailUnavailable = errors.New("email delivery is not configured")
	// ErrEmailRateLimited — inside the resend cooldown or the daily cap.
	ErrEmailRateLimited = errors.New("too many emails to this address")
)

// EmailSender delivers one plain-text email.
type EmailSender interface {
	SendEmail(ctx context.Context, to, subject, text string) error
}

// LogEmailSender prints instead of sending. Development/test only: routes.go
// wires it solely under MOCK_MODE.
type LogEmailSender struct{}

func (LogEmailSender) SendEmail(_ context.Context, to, subject, text string) error {
	log.Printf("MOCK EMAIL to %q: %s: %s", to, subject, text)
	return nil
}

// EmailCodeService proves that the person signed in also reads the inbox they
// typed. The code is typed into their session rather than being a link, so a
// stranger who signed up with someone else's email cannot get the real owner
// to confirm the stranger's account with one click. Codes are stored like
// worker login codes (see OTPService): HMAC only, single-use, few guesses.
type EmailCodeService struct {
	rdb    *redis.Client
	sender EmailSender
}

// NewEmailCodeService — sender may be nil, in which case Issue returns ErrEmailUnavailable.
func NewEmailCodeService(rdb *redis.Client, sender EmailSender) *EmailCodeService {
	return &EmailCodeService{rdb: rdb, sender: sender}
}

func emailCodeDigest(userID, code string) string {
	return hex.EncodeToString(models.BlindIndex("email-code:" + userID + ":" + code))
}

// Issue emails userID a code. When the address already belongs to a confirmed
// account it emails that owner a notice instead, and the caller is told
// nothing: limits, result and timing are the same either way.
func (s *EmailCodeService) Issue(ctx context.Context, userID, email, ip string, taken bool) error {
	if s == nil || s.rdb == nil || s.sender == nil {
		return ErrEmailUnavailable
	}
	ok, err := s.rdb.SetNX(ctx, "emailcode:cooldown:"+userID, 1, emailCodeCooldown).Result()
	if err != nil {
		return fmt.Errorf("email code cooldown: %w", err)
	}
	if !ok {
		return ErrEmailRateLimited
	}
	// The connection's own share is checked first: a refused request must not
	// eat into what is left for everyone else.
	address := normalizeEmail(email)
	if err := s.countDaily(ctx, "email-code-source:"+sourceOf(ip)+":"+address, maxEmailCodesDailyPerSource); err != nil {
		return err
	}
	if err := s.countDaily(ctx, "email-code-address:"+address, maxEmailCodesDaily); err != nil {
		return err
	}

	code, err := generateOTP()
	if err != nil {
		return err
	}
	// Nothing a stranger typed goes into these messages, so they cannot be
	// used to send someone else's words under our name.
	subject := "Your Haytcharr code is " + code
	text := "Your Haytcharr code is " + code + ".\n\nType it on the page you have open. It works for 15 minutes.\n\n" +
		"Did not ask for this? Ignore this email. Never share the code with anyone, including us."
	stored := emailCodeDigest(userID, code)
	if taken {
		subject = "You already have a Haytcharr account"
		text = "Someone just tried to open a new Haytcharr account with this email, but you already have one.\n\n" +
			"If it was you, sign in with your usual password instead.\n\nIf it was not you, you do not need to do anything."
		stored = "no-code" // never equals a digest
	}
	pipe := s.rdb.TxPipeline()
	pipe.Set(ctx, "emailcode:code:"+userID, stored, emailCodeTTL)
	pipe.Del(ctx, "emailcode:attempts:"+userID)
	if _, err := pipe.Exec(ctx); err != nil {
		return fmt.Errorf("email code store: %w", err)
	}

	sendCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), otpSendTimeout)
	go func() {
		defer cancel()
		if err := s.sender.SendEmail(sendCtx, email, subject, text); err != nil {
			log.Printf("email code send failed for %s: %v", userID, err)
		}
	}()
	return nil
}

// countDaily counts one email against a 24-hour limit.
func (s *EmailCodeService) countDaily(ctx context.Context, what string, limit int64) error {
	key := "emailcode:daily:" + hex.EncodeToString(models.BlindIndex(what))
	n, err := s.rdb.Incr(ctx, key).Result()
	if err != nil {
		return fmt.Errorf("email code daily cap: %w", err)
	}
	if n == 1 {
		s.rdb.Expire(ctx, key, 24*time.Hour)
	}
	if n > limit {
		return ErrEmailRateLimited
	}
	return nil
}

// sourceOf groups IPv6 addresses by /64: one home or server holds a whole /64.
func sourceOf(ip string) string {
	a, err := netip.ParseAddr(ip)
	if err != nil {
		return ip
	}
	if a = a.Unmap(); a.Is6() {
		if p, err := a.WithZone("").Prefix(64); err == nil {
			return p.String()
		}
	}
	return a.String()
}

// Verify reports whether code is the live code for userID, consuming it on success.
func (s *EmailCodeService) Verify(ctx context.Context, userID, code string) (bool, error) {
	if s == nil || s.rdb == nil {
		return false, ErrEmailUnavailable
	}
	if len(code) != otpDigits {
		return false, nil
	}
	n, err := verifyScript.Run(ctx, s.rdb,
		[]string{"emailcode:code:" + userID, "emailcode:attempts:" + userID},
		emailCodeDigest(userID, code), maxOTPAttempts, emailCodeTTL.Milliseconds()).Int()
	if err != nil {
		return false, fmt.Errorf("email code verify: %w", err)
	}
	return n == 1, nil
}
