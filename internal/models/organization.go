package models

import (
	"time"

	"go-payroll-engine/pkg/money"

	"github.com/google/uuid"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

// Organization — the top of the DAG; every other record hangs off this node.
type Organization struct {
	ID           string `gorm:"primaryKey" json:"id"`
	Name         string `json:"name" binding:"required"`
	PasswordHash string `json:"-"` // bcrypt — never serialised to JSON
	Role         string `gorm:"default:admin" json:"role"`
	DataRegion   string `gorm:"default:ng" json:"data_region"` // "ng" | "eu" | "us" — enforced by DataResidency middleware

	// Currency is the org's operating currency — every employee salary,
	// payroll amount, and EWA advance under this org is denominated in it,
	// and every ledger account this org owns is opened in it. Set implicitly
	// at creation (default NGN) and never changed after: migration 000029's
	// trigger enforces that at the database level, because switching it out
	// from under an org's existing ledger history would corrupt the ledger's
	// per-account currency invariant, not convert anything.
	Currency money.Currency `gorm:"default:NGN" json:"currency"`

	// IsD2C flags a direct-to-consumer org — a worker onboarded without an
	// employer running payroll for them (see migration 000030). Their single
	// Employee record is themself, not staff of a business; EWA eligibility
	// and settlement for this org come from observed bank deposit history
	// and direct debit rather than payroll accrual and deduction. Query this
	// explicitly wherever that distinction matters — don't infer it from the
	// absence of payroll activity.
	IsD2C bool `gorm:"column:is_d2c;default:false" json:"is_d2c"`

	// VerificationStatus gates money and staff changes (migration 000036).
	// The database default is "verified": only self sign-up starts lower.
	VerificationStatus VerificationStatus `gorm:"default:verified" json:"verification_status"`

	IsActive  bool           `gorm:"default:true" json:"is_active"`
	CreatedAt time.Time      `json:"created_at"`
	UpdatedAt time.Time      `json:"updated_at"`
	DeletedAt gorm.DeletedAt `gorm:"index" json:"-"`
}

// BeforeCreate — ORG- prefix; consistent with EMP-, PAY-, ITEM- naming convention.
func (o *Organization) BeforeCreate(tx *gorm.DB) (err error) {
	if o.ID == "" {
		o.ID = "ORG-" + uuid.New().String()[:8]
	}
	return
}

// PasswordCost — bcrypt work factor for org passwords.
const PasswordCost = 12

// SetPassword — hashes the password with bcrypt at PasswordCost; never store plaintext.
func (o *Organization) SetPassword(plain string) error {
	hash, err := bcrypt.GenerateFromPassword([]byte(plain), PasswordCost)
	if err != nil {
		return err
	}
	o.PasswordHash = string(hash)
	return nil
}

// OrgCurrencyTx loads an org's operating currency — the single source of
// truth every ledger posting, provider-routing decision, and EWA policy
// default keys off instead of an implicit NGN. A cheap primary-key lookup:
// callers that already hold `tx` from WithOrgScope pay one extra indexed
// read, not a new transaction.
func OrgCurrencyTx(tx *gorm.DB, orgID string) (money.Currency, error) {
	var org Organization
	if err := tx.Select("currency").First(&org, "id = ?", orgID).Error; err != nil {
		return "", err
	}
	return org.Currency, nil
}

// D2C consent types — see D2CHandler.Signup and D2CBankLinkHandler's
// CompleteLink/AuthorizeDebit for where each is granted, and its
// Revoke/RevokeDebitMandate for where each is withdrawn. Named here rather
// than left as repeated string literals because HasActiveConsent
// enforcement (services package) and consent recording (handlers package)
// both have to spell the exact same string — a typo in either would
// silently defeat enforcement.
const (
	ConsentTypeD2CDisclosure   = "d2c_direct_debit_disclosure"
	ConsentTypeD2CBankLinkRead = "d2c_bank_link_read"
	ConsentTypeD2CDebitMandate = "d2c_debit_mandate"
)

// ConsentRecord — NDPR Art. 26; append-only, withdrawal creates a new row.
type ConsentRecord struct {
	ID             string     `gorm:"primaryKey" json:"id"`
	OrganizationID string     `gorm:"index;not null" json:"organization_id"`
	EmployeeID     string     `gorm:"index;not null" json:"employee_id"`
	ConsentType    string     `json:"consent_type"` // "payroll_processing" | "ewa_access" | "data_sharing"
	Granted        bool       `json:"granted"`      // true = consent given, false = withdrawn
	IPAddress      string     `json:"ip_address"`
	UserAgent      string     `json:"user_agent"`
	ConsentedAt    time.Time  `json:"consented_at"`
	ExpiresAt      *time.Time `json:"expires_at,omitempty"` // nil = indefinite
}

// BeforeCreate — CON- prefix; auditors love a consistent namespace.
func (cr *ConsentRecord) BeforeCreate(tx *gorm.DB) (err error) {
	if cr.ID == "" {
		cr.ID = "CON-" + uuid.New().String()[:8]
	}
	return
}

// HasActiveConsent — true if the most recent ConsentRecord for this
// (org, employee, consent type) is granted and not expired.
//
// ConsentRecord is append-only — a withdrawal is a new row with
// Granted: false, never an edit to the original grant — so this has to
// look at the latest row, not merely whether a granted row was ever
// recorded. Counting any matching granted=true row (the previous
// implementation) let a since-withdrawn consent's original grant row keep
// reporting active forever, because that row is never deleted or updated;
// only the newest row for this (org, employee, consent_type) reflects the
// current state.
func HasActiveConsent(db *gorm.DB, orgID, employeeID, consentType string) bool {
	var latest ConsentRecord
	err := db.Where("organization_id = ? AND employee_id = ? AND consent_type = ?", orgID, employeeID, consentType).
		Order("consented_at DESC").
		First(&latest).Error
	if err != nil {
		return false
	}
	return latest.Granted && (latest.ExpiresAt == nil || latest.ExpiresAt.After(time.Now()))
}

// BVNVerification — outcome row from a BVN check; stores response hash, never the BVN itself.
type BVNVerification struct {
	ID             string    `gorm:"primaryKey" json:"id"`
	OrganizationID string    `gorm:"index;not null" json:"organization_id"`
	EmployeeID     string    `gorm:"uniqueIndex;not null" json:"employee_id"` // one verification per employee
	Provider       string    `json:"provider"`                                // "dojah" | "smile" | "prembly"
	Status         string    `json:"status"`                                  // "verified" | "failed" | "pending"
	ResponseHash   string    `json:"response_hash"`                           // SHA-256 of provider response — not the BVN
	VerifiedAt     time.Time `json:"verified_at"`
	CreatedAt      time.Time `json:"created_at"`
}

// BeforeCreate — BVN- prefix; keeps the audit trail readable.
func (b *BVNVerification) BeforeCreate(tx *gorm.DB) (err error) {
	if b.ID == "" {
		b.ID = "BVN-" + uuid.New().String()[:8]
	}
	return
}
