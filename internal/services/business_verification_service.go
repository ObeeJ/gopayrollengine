package services

import (
	"context"
	"errors"
	"fmt"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	"go-payroll-engine/internal/models"
	"go-payroll-engine/internal/validate"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

var (
	ErrInvalidVerification  = errors.New("invalid business details")
	ErrVerificationNotOpen  = errors.New("these details have already been sent")
	ErrVerificationNotFound = errors.New("organization not found")
)

// CAC numbers: an optional RC/BN/IT prefix and digits.
var registrationNumber = regexp.MustCompile(`^(RC|BN|IT)?[0-9]{3,10}$`)

// BusinessVerificationService records what a business says about itself and
// what the reviewer decided.
type BusinessVerificationService struct{}

func NewBusinessVerificationService() *BusinessVerificationService {
	return &BusinessVerificationService{}
}

// IsVerified — read on every gated request, so a decision applies at once
// rather than when the token expires.
func (s *BusinessVerificationService) IsVerified(orgID string) (bool, error) {
	var org models.Organization
	if err := models.DB.Select("verification_status").First(&org, "id = ?", orgID).Error; err != nil {
		return false, err
	}
	return org.VerificationStatus == models.VerificationVerified, nil
}

// Get returns the organization and what it sent (nil if nothing yet).
func (s *BusinessVerificationService) Get(ctx context.Context, orgID string) (*models.Organization, *models.BusinessVerification, error) {
	var org models.Organization
	var rows []models.BusinessVerification
	err := models.WithOrgScope(ctx, orgID, func(tx *gorm.DB) error {
		if err := tx.First(&org, "id = ?", orgID).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return ErrVerificationNotFound
			}
			return err
		}
		return tx.Where("organization_id = ?", orgID).Limit(1).Find(&rows).Error
	})
	if err != nil {
		return nil, nil, err
	}
	if len(rows) == 0 {
		return &org, nil, nil
	}
	return &org, &rows[0], nil
}

// BusinessDetails is the onboarding form.
type BusinessDetails struct {
	LegalName, RegistrationType, RegistrationNumber, Address, OwnerName, OwnerPhone string
}

func (d *BusinessDetails) clean() error {
	d.LegalName = strings.TrimSpace(d.LegalName)
	d.Address = strings.TrimSpace(d.Address)
	d.OwnerName = strings.TrimSpace(d.OwnerName)
	d.OwnerPhone = strings.TrimSpace(d.OwnerPhone)
	d.RegistrationNumber = strings.ToUpper(strings.NewReplacer(" ", "", "-", "", "/", "").Replace(d.RegistrationNumber))
	bad := func(msg string) error { return fmt.Errorf("%w: %s", ErrInvalidVerification, msg) }
	between := func(v string, lo, hi int) bool { n := utf8.RuneCountInString(v); return n >= lo && n <= hi }
	switch d.RegistrationType {
	case models.RegistrationNotRegistered:
		d.RegistrationNumber = ""
	case models.RegistrationCompany, models.RegistrationBusinessName, models.RegistrationOrganisation:
		if !registrationNumber.MatchString(d.RegistrationNumber) {
			return bad("registration number is not valid")
		}
	default:
		return bad("registration type is not valid")
	}
	switch {
	case !between(d.LegalName, 2, 200):
		return bad("business name must be 2 to 200 characters")
	case !between(d.Address, 5, 300):
		return bad("address must be 5 to 300 characters")
	case !between(d.OwnerName, 3, 120):
		return bad("owner's name must be 3 to 120 characters")
	case !validate.Phone(d.OwnerPhone):
		return bad("phone must be in international format, e.g. +2348012345678")
	}
	return nil
}

// Submit sends the details for review. Allowed only before a review starts or
// after a rejection: what the reviewer is reading must not change under them,
// and a verified business must not be able to un-verify itself.
func (s *BusinessVerificationService) Submit(ctx context.Context, orgID, userID string, d BusinessDetails, actor Actor) error {
	if err := d.clean(); err != nil {
		return err
	}
	return models.WithOrgScope(ctx, orgID, func(tx *gorm.DB) error {
		before, err := lockStatus(tx, orgID)
		if err != nil {
			return err
		}
		if before != models.VerificationUnverified && before != models.VerificationRejected {
			return ErrVerificationNotOpen
		}
		if n, err := confirmedEmails(tx.Where("id = ?", userID), orgID); err != nil {
			return err
		} else if n == 0 {
			return ErrEmailNotConfirmed
		}
		row := models.BusinessVerification{OrganizationID: orgID, LegalName: d.LegalName,
			RegistrationType: d.RegistrationType, RegistrationNumber: d.RegistrationNumber,
			Address: models.EncryptedString(d.Address), OwnerName: models.EncryptedString(d.OwnerName),
			OwnerPhone: models.EncryptedString(d.OwnerPhone), SubmittedBy: actor.Name, SubmittedAt: time.Now()}
		if err := tx.Clauses(clause.OnConflict{Columns: []clause.Column{{Name: "organization_id"}}, UpdateAll: true}).
			Create(&row).Error; err != nil {
			return err
		}
		return setStatus(tx, orgID, before, models.VerificationPending, actor)
	})
}

// Pending lists the organizations waiting for a decision, longest wait first.
func (s *BusinessVerificationService) Pending(ctx context.Context) ([]models.Organization, error) {
	var orgs []models.Organization
	err := models.DB.WithContext(ctx).Where("verification_status = ?", models.VerificationPending).
		Order("updated_at, id").Find(&orgs).Error
	return orgs, err
}

// Review records a decision. "approve" needs details waiting for review;
// "reject" also works on a verified business, to lock it again.
func (s *BusinessVerificationService) Review(ctx context.Context, orgID, decision, reviewer, note string) (models.VerificationStatus, error) {
	reviewer, note = strings.TrimSpace(reviewer), strings.TrimSpace(note)
	if reviewer == "" {
		return "", fmt.Errorf("%w: say who is deciding", ErrInvalidVerification)
	}
	var next models.VerificationStatus
	switch decision {
	case "approve":
		next = models.VerificationVerified
	case "reject":
		next = models.VerificationRejected
		if note == "" {
			return "", fmt.Errorf("%w: a rejection needs a note telling the business what to fix", ErrInvalidVerification)
		}
	default:
		return "", fmt.Errorf("%w: decision must be approve or reject", ErrInvalidVerification)
	}
	err := models.WithOrgScope(ctx, orgID, func(tx *gorm.DB) error {
		before, err := lockStatus(tx, orgID)
		if err != nil {
			return err
		}
		if before != models.VerificationPending && (next != models.VerificationRejected || before != models.VerificationVerified) {
			return fmt.Errorf("%w: organization is %s", ErrInvalidVerification, before)
		}
		if next == models.VerificationVerified {
			if n, err := confirmedEmails(tx, orgID); err != nil {
				return err
			} else if n == 0 {
				return fmt.Errorf("%w: nobody at this business has confirmed their email", ErrInvalidVerification)
			}
		}
		// An organization we created by hand has no row to update; that is fine.
		if err := tx.Model(&models.BusinessVerification{}).Where("organization_id = ?", orgID).Updates(map[string]any{
			"reviewed_by": reviewer, "reviewed_at": time.Now(), "review_note": note}).Error; err != nil {
			return err
		}
		return setStatus(tx, orgID, before, next, Actor{Name: reviewer})
	})
	return next, err
}

func confirmedEmails(tx *gorm.DB, orgID string) (n int64, err error) {
	err = tx.Model(&models.EmployerUser{}).Where("organization_id = ? AND is_active AND email_confirmed_at IS NOT NULL", orgID).Count(&n).Error
	return n, err
}

func lockStatus(tx *gorm.DB, orgID string) (models.VerificationStatus, error) {
	var org models.Organization
	err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Select("id, verification_status").First(&org, "id = ?", orgID).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return "", ErrVerificationNotFound
	}
	return org.VerificationStatus, err
}

func setStatus(tx *gorm.DB, orgID string, before, after models.VerificationStatus, actor Actor) error {
	if err := tx.Model(&models.Organization{}).Where("id = ?", orgID).
		Updates(map[string]any{"verification_status": after, "updated_at": time.Now()}).Error; err != nil {
		return err
	}
	return models.AppendAuditTx(tx, orgID, "Organization", orgID, "verification_"+string(after), string(before), string(after), actor.IP, actor.Name)
}
