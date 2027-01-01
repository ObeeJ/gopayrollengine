package models

import (
	"errors"
	"time"

	"gorm.io/gorm"
)

// VerificationStatus — whether Haytcharr has confirmed a business is real.
type VerificationStatus string

const (
	VerificationUnverified VerificationStatus = "unverified" // signed up, details not sent
	VerificationPending    VerificationStatus = "pending"    // details sent, waiting for review
	VerificationVerified   VerificationStatus = "verified"
	VerificationRejected   VerificationStatus = "rejected" // may correct and send again
)

// ErrBusinessNotVerified means money must not leave for this organization now.
var ErrBusinessNotVerified = errors.New("business is not verified")

// RequireVerifiedTx is the last check before money leaves. The API refuses an
// unverified business too, but a payout waits in a queue, and the business may
// have been locked since. Call it in the transaction that loads the payout.
func RequireVerifiedTx(tx *gorm.DB, orgID string) error {
	var org Organization
	if err := tx.Select("id, verification_status").First(&org, "id = ?", orgID).Error; err != nil {
		return err
	}
	if org.VerificationStatus != VerificationVerified {
		return ErrBusinessNotVerified
	}
	return nil
}

// Registration types a business can choose.
const (
	RegistrationCompany       = "company"        // RC number
	RegistrationBusinessName  = "business_name"  // BN number
	RegistrationOrganisation  = "organisation"   // NGO, church, school trustees: IT number
	RegistrationNotRegistered = "not_registered" // no CAC number; the reviewer calls the owner
)

// BusinessVerification is what a business told us about itself (KYB). One
// current row per organization; changes are recorded in the audit log.
type BusinessVerification struct {
	OrganizationID     string          `gorm:"primaryKey" json:"-"`
	LegalName          string          `json:"legal_name"`
	RegistrationType   string          `json:"registration_type"`
	RegistrationNumber string          `json:"registration_number"`
	Address            EncryptedString `json:"address"`
	OwnerName          EncryptedString `json:"owner_name"`
	OwnerPhone         EncryptedString `json:"owner_phone"`
	SubmittedBy        string          `json:"-"`
	SubmittedAt        time.Time       `json:"submitted_at"`
	ReviewedBy         string          `json:"-"`
	ReviewedAt         *time.Time      `json:"reviewed_at,omitempty"`
	ReviewNote         string          `json:"review_note"`
}
