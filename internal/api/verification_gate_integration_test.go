//go:build integration

package api

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"net/http/httptest"
	"os"
	"regexp"
	"sort"
	"strings"
	"sync"
	"testing"
	"time"

	"go-payroll-engine/internal/api/middleware"
	"go-payroll-engine/internal/models"
	"go-payroll-engine/internal/services"
	"go-payroll-engine/internal/testutil"
	"go-payroll-engine/internal/workers"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

// These tests drive the REAL router (SetupRouter), not a copy of its
// middleware, and as the production database role: the point is that no route
// is missing its lock.
func realRouter(t *testing.T) *gin.Engine {
	t.Helper()
	if os.Getenv("DATABASE_URL") == "" || os.Getenv("REDIS_URL") == "" {
		t.Skip("DATABASE_URL and REDIS_URL not set — skipping router integration test")
	}
	db, err := gorm.Open(postgres.Open(os.Getenv("DATABASE_URL")), &gorm.Config{})
	require.NoError(t, err)
	models.DB = db
	models.InitEncryption()
	gin.SetMode(gin.TestMode)
	t.Setenv("MOCK_MODE", "true") // emails are printed, and inbox() reads them
	log.SetOutput(&mail)
	t.Cleanup(func() { log.SetOutput(os.Stderr) })
	middleware.InitJWT()
	workers.InitAsynqClient()
	workers.InitRedisClient()
	testutil.UseAppRoleDB(t)
	return SetupRouter()
}

var caller struct {
	sync.Mutex
	n int
}

func call(t *testing.T, r http.Handler, method, path, token string, body any) (int, map[string]any) {
	t.Helper()
	// A new address per call: the rate limits are per IP.
	caller.Lock()
	caller.n++
	ip := fmt.Sprintf("10.9.%d.%d", caller.n/250, caller.n%250+1)
	caller.Unlock()
	return callFrom(t, r, ip, method, path, token, body)
}

func callFrom(t *testing.T, r http.Handler, ip, method, path, token string, body any) (int, map[string]any) {
	t.Helper()
	b, err := json.Marshal(body)
	require.NoError(t, err)
	req := httptest.NewRequest(method, path, bytes.NewReader(b))
	req.RemoteAddr = ip + ":1000"
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Idempotency-Key", uuid.NewString())
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	out := map[string]any{}
	_ = json.Unmarshal(w.Body.Bytes(), &out)
	return w.Code, out
}

const goodPassword = "correct-horse-battery-1"

func signUp(t *testing.T, r http.Handler) (orgID, token, email string) {
	t.Helper()
	email = "owner-" + uuid.NewString()[:8] + "@example.com"
	code, out := call(t, r, "POST", "/api/v1/auth/signup", "", gin.H{"business_name": "Mama Put", "email": email, "password": goodPassword})
	require.Equal(t, http.StatusCreated, code, "%v", out)
	return out["org_id"].(string), out["token"].(string), email
}

// mail collects what the mock email sender prints.
var mail safeBuffer

type safeBuffer struct {
	sync.Mutex
	b bytes.Buffer
}

func (s *safeBuffer) Write(p []byte) (int, error) { s.Lock(); defer s.Unlock(); return s.b.Write(p) }
func (s *safeBuffer) String() string              { s.Lock(); defer s.Unlock(); return s.b.String() }

// inbox waits for the nth message to an address (sending is in the background).
func inbox(t *testing.T, email string, nth int) string {
	t.Helper()
	var got []string
	require.Eventually(t, func() bool {
		got = nil
		for _, m := range strings.Split(mail.String(), "MOCK EMAIL to ")[1:] {
			if strings.HasPrefix(m, fmt.Sprintf("%q", email)) {
				got = append(got, m)
			}
		}
		return len(got) >= nth
	}, 5*time.Second, 10*time.Millisecond, "no message %d to %s", nth, email)
	return got[nth-1]
}

var sixDigits = regexp.MustCompile(`code is (\d{6})`)

func confirm(t *testing.T, r http.Handler, token, code string) (int, map[string]any) {
	t.Helper()
	return call(t, r, "POST", "/api/v1/onboarding/confirm-email", token, gin.H{"code": code})
}

// confirmedSignUp is signUp plus the emailed code.
func confirmedSignUp(t *testing.T, r http.Handler) (orgID, token, email string) {
	t.Helper()
	orgID, token, email = signUp(t, r)
	code, out := confirm(t, r, token, sixDigits.FindStringSubmatch(inbox(t, email, 1))[1])
	require.Equal(t, 200, code, "%v", out)
	return orgID, token, email
}

func details() gin.H {
	return gin.H{"legal_name": "Mama Put Foods Ltd", "registration_type": "company", "registration_number": "rc 123-4567",
		"address": "12 Allen Avenue, Ikeja", "owner_name": "Ada Bello", "owner_phone": "+2348012345678"}
}

func review(orgID, decision, note string) error {
	_, err := services.NewBusinessVerificationService().Review(context.Background(), orgID, decision, "tester", note)
	return err
}

func TestSignUp_ShortFormSignsInStraightAway(t *testing.T) {
	r := realRouter(t)
	orgID, token, email := signUp(t, r)

	code, out := call(t, r, "GET", "/api/v1/onboarding/", token, nil)
	require.Equal(t, 200, code)
	assert.Equal(t, "unverified", out["status"])
	assert.Equal(t, "Mama Put", out["business_name"])
	code, _ = call(t, r, "GET", "/api/v1/employees/", token, nil)
	assert.Equal(t, 200, code, "an unverified business can look around")

	code, out = call(t, r, "POST", "/api/v1/auth/login", "", gin.H{"email": email, "password": goodPassword})
	require.Equal(t, 200, code)
	assert.Equal(t, orgID, out["org_id"])
	assert.Equal(t, false, out["must_change_password"])

	for _, bad := range []gin.H{
		{"business_name": "X", "email": "a@example.com", "password": goodPassword},
		{"business_name": "Shop", "email": "nope", "password": goodPassword},
		{"business_name": "Shop", "email": "a@example.com", "password": "short"},
		{"business_name": "Shop", "email": "a@example.com"},
	} {
		code, _ = call(t, r, "POST", "/api/v1/auth/signup", "", bad)
		assert.Equal(t, 400, code, "%v", bad)
	}
}

// Every employer change, and every read that is itself the product, must be
// refused. Walking the router means a route added next year is covered too.
func TestVerificationGate_NoEmployerRouteIsMissed(t *testing.T) {
	r := realRouter(t)
	orgID, admin, _ := signUp(t, r)
	// Role checks run first on some routes, so use the role each one wants.
	compliance, err := middleware.IssueToken(orgID, "compliance", time.Hour)
	require.NoError(t, err)

	lockedReads := map[string]bool{
		"/api/v1/analytics/predictive": true, "/api/v1/analytics/workforce-dependency": true,
		"/api/v1/legal-posture": true, "/api/v1/payrolls/statutory-schedule": true, "/api/v1/compliance/report": true,
	}
	param := regexp.MustCompile(`:[a-z_]+`)
	writes, reads := 0, 0
	for _, route := range r.Routes() {
		p := route.Path
		if !strings.HasPrefix(p, "/api/v1/") || strings.HasPrefix(p, "/api/v1/auth/") || strings.HasPrefix(p, "/api/v1/worker/") ||
			strings.HasPrefix(p, "/api/v1/webhooks/") || strings.HasPrefix(p, "/api/v1/d2c/") || strings.HasPrefix(p, "/api/v1/onboarding/") ||
			strings.HasPrefix(p, "/api/v1/public/") {
			continue
		}
		if route.Method == "GET" && !lockedReads[p] {
			continue
		}
		token := admin
		if strings.HasPrefix(p, "/api/v1/compliance") {
			token = compliance
		}
		code, out := call(t, r, route.Method, param.ReplaceAllString(p, "x"), token, gin.H{})
		assert.Equal(t, 403, code, "%s %s", route.Method, p)
		assert.Equal(t, "verification_required", out["code"], "%s %s", route.Method, p)
		if route.Method == "GET" {
			reads++
		} else {
			writes++
		}
	}
	assert.Equal(t, len(lockedReads), reads)
	assert.GreaterOrEqual(t, writes, 17, "the walk must really have covered the write routes")
	t.Logf("refused %d writes and %d reads", writes, reads)
}

func TestVerificationGate_WorkerAdvance(t *testing.T) {
	r := realRouter(t)
	orgID, _, _ := signUp(t, r)
	emp := models.Employee{OrganizationID: orgID, Name: "Musa", Email: "m@example.com", AccountNumber: "0123456789", BankCode: "058"}
	require.NoError(t, models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
		if err := tx.Create(&emp).Error; err != nil {
			return err
		}
		return tx.Create(&models.User{EmployeeID: emp.ID, OrgID: orgID, Phone: "+234" + fmt.Sprint(time.Now().UnixNano())[9:19]}).Error
	}))
	token, err := middleware.IssueWorkerToken(orgID, emp.ID, time.Hour)
	require.NoError(t, err)
	code, out := call(t, r, "POST", "/api/v1/worker/advances", token, gin.H{"amount": 100000})
	assert.Equal(t, 403, code)
	assert.Equal(t, "verification_required", out["code"])
	assert.Contains(t, out["error"], "your employer", "a worker is not told to set up a business")
}

func TestOnboarding_SubmitReviewUnlock(t *testing.T) {
	r := realRouter(t)
	orgID, token, _ := confirmedSignUp(t, r)
	staff := func() (int, map[string]any) { return call(t, r, "POST", "/api/v1/employees/", token, gin.H{}) }

	for field, bad := range map[string]string{"registration_number": "abc", "registration_type": "verified", "owner_phone": "0801", "address": "x", "legal_name": " ", "owner_name": "A"} {
		d := details()
		d[field] = bad
		code, _ := call(t, r, "POST", "/api/v1/onboarding/", token, d)
		assert.Equal(t, 400, code, field)
	}
	assert.Error(t, review(orgID, "approve", ""), "nothing was sent, so nothing can be approved")

	// A viewer cannot speak for the business.
	viewer, err := middleware.IssueToken(orgID, "viewer", time.Hour)
	require.NoError(t, err)
	code, _ := call(t, r, "POST", "/api/v1/onboarding/", viewer, details())
	assert.Equal(t, 403, code)

	code, out := call(t, r, "POST", "/api/v1/onboarding/", token, details())
	require.Equal(t, 202, code, "%v", out)
	code, _ = call(t, r, "POST", "/api/v1/onboarding/", token, details())
	assert.Equal(t, 409, code, "details must not change while they are being reviewed")
	code, _ = staff()
	assert.Equal(t, 403, code, "sending details does not unlock anything by itself")

	// Personal details are not readable in the database.
	var raw struct{ Address, OwnerName, OwnerPhone, RegistrationNumber string }
	require.NoError(t, models.WithOrgScope(context.Background(), orgID, func(tx *gorm.DB) error {
		return tx.Raw("SELECT address, owner_name, owner_phone, registration_number FROM business_verifications WHERE organization_id = ?", orgID).Scan(&raw).Error
	}))
	assert.Equal(t, "RC1234567", raw.RegistrationNumber)
	assert.NotContains(t, raw.Address+raw.OwnerName+raw.OwnerPhone, "Ada")
	assert.NotContains(t, raw.OwnerPhone, "8012345678")

	// Sent back: the admin sees why, with their answers; a viewer sees no personal details.
	assert.Error(t, review(orgID, "reject", ""), "a rejection must say why")
	require.NoError(t, review(orgID, "reject", "The CAC number belongs to another name"))
	_, out = call(t, r, "GET", "/api/v1/onboarding/", token, nil)
	assert.Equal(t, "rejected", out["status"])
	assert.Equal(t, "The CAC number belongs to another name", out["review_note"])
	assert.Equal(t, "Ada Bello", out["details"].(map[string]any)["owner_name"])
	_, out = call(t, r, "GET", "/api/v1/onboarding/", viewer, nil)
	assert.Nil(t, out["details"])

	// Unregistered businesses can apply too. Approval unlocks the same token.
	d := details()
	d["registration_type"], d["registration_number"] = "not_registered", ""
	code, out = call(t, r, "POST", "/api/v1/onboarding/", token, d)
	require.Equal(t, 202, code, "%v", out)
	require.NoError(t, review(orgID, "approve", ""))
	code, out = staff()
	assert.Equal(t, 400, code, "past the lock: now it is the staff form's own check, %v", out)
	code, _ = call(t, r, "GET", "/api/v1/legal-posture", token, nil)
	assert.Equal(t, 200, code)

	code, _ = call(t, r, "POST", "/api/v1/onboarding/", token, details())
	assert.Equal(t, 409, code, "a verified business cannot reopen its own review")
	require.NoError(t, review(orgID, "reject", "Fraud report"))
	code, _ = staff()
	assert.Equal(t, 403, code, "the lock can be put back at once")
}

func TestVerification_ExistingAndOperatorMadeBusinessesStayOpen(t *testing.T) {
	r := realRouter(t)
	id := "ORG-" + uuid.NewString()[:8]
	require.NoError(t, models.DB.Exec("INSERT INTO organizations (id, name, created_at, updated_at) VALUES (?, 'Old', NOW(), NOW())", id).Error)
	org, _, _, err := services.NewEmployerUserService().CreateOrganization(context.Background(), "By hand", "NGN", uuid.NewString()[:8]+"@example.com")
	require.NoError(t, err)
	for _, o := range []string{id, org.ID} {
		token, err := middleware.IssueToken(o, "admin", time.Hour)
		require.NoError(t, err)
		code, _ := call(t, r, "POST", "/api/v1/employees/", token, gin.H{})
		assert.Equal(t, 400, code, "not locked")
	}
}

func TestVerification_OneBusinessCannotReadAnothers(t *testing.T) {
	r := realRouter(t)
	a, token, _ := confirmedSignUp(t, r)
	b, _, _ := signUp(t, r)
	code, _ := call(t, r, "POST", "/api/v1/onboarding/", token, details())
	require.Equal(t, 202, code)
	var n int64
	require.NoError(t, models.WithOrgScope(context.Background(), b, func(tx *gorm.DB) error {
		return tx.Model(&models.BusinessVerification{}).Where("organization_id = ?", a).Count(&n).Error
	}))
	assert.Zero(t, n)
}

// A stranger must not learn from any answer whether an email has an account,
// must not be able to hold someone else's email, and must not get in with it.
func TestSignUp_ExistingEmailIsNotRevealedOrTaken(t *testing.T) {
	r := realRouter(t)
	realOrg, _, email := confirmedSignUp(t, r)

	const otherPassword = "a-different-password-2"
	shape := func(address string) (string, string, []string) {
		code, out := call(t, r, "POST", "/api/v1/auth/signup", "", gin.H{"business_name": "Copy", "email": address, "password": otherPassword})
		require.Equal(t, http.StatusCreated, code)
		keys := make([]string, 0, len(out))
		for k := range out {
			keys = append(keys, k)
		}
		sort.Strings(keys)
		return out["org_id"].(string), out["token"].(string), keys
	}
	fresh := "new-" + uuid.NewString()[:8] + "@example.com"
	freshOrg, freshToken, freshKeys := shape(fresh)
	copyOrg, copyToken, copyKeys := shape(strings.ToUpper(email))
	assert.Equal(t, freshKeys, copyKeys)
	assert.NotEqual(t, realOrg, copyOrg)

	// Every later step answers the same for both.
	for _, step := range []func(token string) (int, map[string]any){
		func(tk string) (int, map[string]any) { return confirm(t, r, tk, "000000") },
		func(tk string) (int, map[string]any) {
			return call(t, r, "POST", "/api/v1/onboarding/email-code", tk, gin.H{})
		},
		func(tk string) (int, map[string]any) { return call(t, r, "POST", "/api/v1/onboarding/", tk, details()) },
	} {
		c1, o1 := step(freshToken)
		c2, o2 := step(copyToken)
		assert.Equal(t, c1, c2)
		assert.Equal(t, o1, o2)
		assert.GreaterOrEqual(t, c1, 400)
	}
	for address, org := range map[string]string{fresh: freshOrg, email: copyOrg} {
		code, out := call(t, r, "POST", "/api/v1/auth/login", "", gin.H{"email": address, "password": otherPassword})
		require.Equal(t, 200, code)
		assert.Equal(t, org, out["org_id"])
	}

	// Only the real owner's inbox says so, with no code in it.
	notice := inbox(t, email, 2)
	assert.Contains(t, notice, "already have")
	assert.NotRegexp(t, `\d{6}`, notice[len(email):])
	assert.NotContains(t, notice, "Copy", "a stranger's words must not go out under our name")

	// And the real owner still signs in to their own business.
	code, out := call(t, r, "POST", "/api/v1/auth/login", "", gin.H{"email": email, "password": goodPassword})
	require.Equal(t, 200, code)
	assert.Equal(t, realOrg, out["org_id"])
}

func TestConfirmEmail_SquatterCannotKeepTheOwnerOut(t *testing.T) {
	r := realRouter(t)
	_, squatter, email := signUp(t, r)
	squatterCode := sixDigits.FindStringSubmatch(inbox(t, email, 1))[1]

	code, out := call(t, r, "POST", "/api/v1/auth/signup", "", gin.H{"business_name": "Real", "email": email, "password": goodPassword})
	require.Equal(t, 201, code)
	owner, ownerOrg := out["token"].(string), out["org_id"]
	ownerCode := sixDigits.FindStringSubmatch(inbox(t, email, 2))[1]

	if ownerCode != squatterCode {
		code, _ = confirm(t, r, squatter, ownerCode)
		assert.Equal(t, 400, code, "a code works only in the session it was sent for")
	}
	code, _ = confirm(t, r, owner, ownerCode)
	require.Equal(t, 200, code)
	code, _ = confirm(t, r, owner, ownerCode)
	assert.Equal(t, 400, code, "a code works once")
	code, _ = confirm(t, r, squatter, squatterCode)
	assert.Equal(t, 409, code, "one confirmed account per email")
	code, out = call(t, r, "POST", "/api/v1/auth/login", "", gin.H{"email": email, "password": goodPassword})
	require.Equal(t, 200, code)
	assert.Equal(t, ownerOrg, out["org_id"])
}

func TestConfirmEmail_FewGuessesAndNoApprovalWithoutIt(t *testing.T) {
	r := realRouter(t)
	orgID, token, email := signUp(t, r)
	right := sixDigits.FindStringSubmatch(inbox(t, email, 1))[1]
	code, out := call(t, r, "POST", "/api/v1/onboarding/", token, details())
	assert.Equal(t, 403, code)
	assert.Equal(t, "email_unconfirmed", out["code"])

	wrong := "000000"
	if right == wrong {
		wrong = "111111"
	}
	for i := 0; i < 5; i++ {
		code, _ = confirm(t, r, token, wrong)
		assert.Equal(t, 400, code)
	}
	code, _ = confirm(t, r, token, right)
	assert.Equal(t, 400, code, "five wrong guesses kill the code")

	// Even details that somehow got in cannot be approved.
	require.NoError(t, models.DB.Exec("UPDATE organizations SET verification_status = 'pending' WHERE id = ?", orgID).Error)
	assert.ErrorContains(t, review(orgID, "approve", ""), "confirmed their email")
}

// Someone who has not confirmed yet must still get back in after strangers
// sign up with the same email.
func TestLogin_LaterSignUpsCannotLockOutTheFirst(t *testing.T) {
	r := realRouter(t)
	org, _, email := signUp(t, r)
	for i := range 6 {
		code, _ := call(t, r, "POST", "/api/v1/auth/signup", "", gin.H{"business_name": "Copy", "email": email, "password": fmt.Sprintf("strangers-password-%d", i)})
		require.Equal(t, 201, code)
	}
	code, out := call(t, r, "POST", "/api/v1/auth/login", "", gin.H{"email": email, "password": goodPassword})
	require.Equal(t, 200, code)
	assert.Equal(t, org, out["org_id"])
	code, _ = call(t, r, "POST", "/api/v1/auth/login", "", gin.H{"email": email, "password": "nobody-has-this-one"})
	assert.Equal(t, 401, code)
}
