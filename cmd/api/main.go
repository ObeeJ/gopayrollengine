package main

import (
	"context"
	"fmt"
	"go-payroll-engine/internal/api"
	"go-payroll-engine/internal/api/middleware"
	"go-payroll-engine/internal/appenv"
	"go-payroll-engine/internal/config"
	"go-payroll-engine/internal/integrations/banklink"
	"go-payroll-engine/internal/integrations/monnify"
	"go-payroll-engine/internal/models"
	"go-payroll-engine/internal/services"
	"go-payroll-engine/internal/workers"
	"go-payroll-engine/pkg/money"
	"log"
	"net/http"
	"os"
	"os/signal"
	"strconv"
	"syscall"
	"time"

	"github.com/hibiken/asynq"
	"github.com/joho/godotenv"
)

func main() {
	_ = godotenv.Load() // .env is optional; production uses real env vars

	// Refuse to start without an explicit, recognised APP_ENV, and refuse
	// insecure fallbacks anywhere but development/test. The old guards tested
	// APP_ENV == "production", so a deployment that forgot APP_ENV (or wrote
	// "prod") ran with a zero AES key, a public JWT secret and mock money.
	if err := appenv.Validate(); err != nil {
		log.Fatal("FATAL: ", err)
	}
	if !appenv.AllowsInsecureDefaults() {
		if os.Getenv("MOCK_MODE") == "true" {
			log.Fatalf("FATAL: MOCK_MODE=true is only allowed when APP_ENV is development or test (got %q). Refusing to start.", appenv.Name())
		}
		for _, name := range []string{"ENCRYPTION_KEK", "ENCRYPTION_HMAC_KEY", "JWT_SECRET"} {
			if os.Getenv(name) == "" {
				log.Fatalf("FATAL: %s is not set (APP_ENV=%s). Refusing to start.", name, appenv.Name())
			}
		}
	}

	cfg := config.Load()

	// How long a payout may be with the bank before its missing callback is
	// treated as a problem (reported, and resolvable by an admin).
	if raw := os.Getenv("PAYROLL_STUCK_AFTER"); raw != "" {
		d, err := time.ParseDuration(raw)
		if err != nil || d <= 0 {
			log.Fatal("FATAL: PAYROLL_STUCK_AFTER must be a positive duration like 2h or 90m")
		}
		models.StuckAfter = d
	}

	models.InitEncryption() // must run before InitDB so the GORM serializer is ready
	models.InitDB()
	middleware.InitJWT() // loads JWT secret after env is confirmed present
	workers.InitAsynqClient()
	workers.InitRedisClient()
	defer workers.CloseAsynqClient()

	switch cfg.AppMode {
	case "seed":
		models.SeedDB()
	case "worker":
		startWorker(cfg.RedisURL)
	case "collect-evidence":
		// Run the SOC 2 evidence collector for yesterday — scheduled daily
		// at 02:15 UTC by the scheduler service (Dockerfile.scheduler,
		// config/scheduler-crontab). Nothing invoked this on its own before
		// that existed; a human had to run it by hand.
		collector := services.NewEvidenceCollector()
		if err := collector.Collect(context.Background(), time.Now().AddDate(0, 0, -1)); err != nil {
			log.Fatal("Evidence collection failed:", err)
		}
	case "snapshot-accruals":
		// Scheduled daily at 17:30 UTC by the scheduler service — see
		// config/scheduler-crontab's own comment on why late in the day,
		// not early morning. Snapshots today's accrual, not yesterday's —
		// the point is to freeze what an eligibility decision made today
		// was actually based on, before anything about the employee
		// (salary, hours approved since) can change under it.
		collector := services.NewAccrualSnapshotCollector()
		if err := collector.Collect(context.Background(), time.Now()); err != nil {
			log.Fatal("Accrual snapshot failed:", err)
		}
	case "reconcile":
		// Scheduled hourly (5 minutes past) by the scheduler service —
		// see config/scheduler-crontab. Threshold defaults to ₦1,000:
		// tight enough to catch a real problem, loose enough that
		// ordinary rounding across many orgs' balances doesn't page anyone.
		thresholdKobo := money.FromNaira(1_000)
		if raw := os.Getenv("RECONCILIATION_DRIFT_THRESHOLD_KOBO"); raw != "" {
			if parsed, err := strconv.ParseInt(raw, 10, 64); err == nil {
				thresholdKobo = money.Kobo(parsed)
			}
		}
		job := services.NewReconciliationJob(monnify.NewClient(), thresholdKobo)
		run, err := job.Run(context.Background())
		if err != nil {
			log.Fatal("Reconciliation failed:", err)
		}
		if run.Alerted {
			log.Printf("reconciliation ALERTED: drift=%v", *run.DriftKobo)
		}
	case "create-org":
		// Employer onboarding: ORG_NAME, ADMIN_EMAIL, optional ORG_CURRENCY
		// (default NGN). Prints the first admin's one-time password to stdout;
		// they must change it at first login. Run with the migration/owner
		// database role, like the other operator modes.
		cur, err := money.ParseCurrency(envOr("ORG_CURRENCY", "NGN"))
		if err != nil {
			log.Fatal("create-org: ", err)
		}
		org, user, temp, err := services.NewEmployerUserService().CreateOrganization(
			context.Background(), os.Getenv("ORG_NAME"), cur, os.Getenv("ADMIN_EMAIL"))
		if err != nil {
			log.Fatal("create-org: ", err)
		}
		// Operator output, not application logs: values come from the operator's
		// own environment, and the password must never reach a log pipeline.
		fmt.Printf("created organization %s (%q)\n", org.ID, org.Name)
		fmt.Printf("first admin: %q (%s)\n", user.Email, user.ID)
		fmt.Printf("temporary password (shown once): %s\n", temp)
	case "review-business":
		// Approve or refuse a business that signed up by itself.
		//   (nothing)                       list everyone waiting
		//   ORG_ID                          show what they sent
		//   ORG_ID DECISION REVIEWER NOTE   DECISION is approve or reject;
		//                                   the business sees NOTE on a reject
		if err := reviewBusiness(context.Background(), os.Getenv("ORG_ID"), os.Getenv("DECISION"),
			os.Getenv("REVIEWER"), os.Getenv("NOTE")); err != nil {
			log.Fatal("review-business: ", err)
		}
	case "collect-d2c-debits":
		// Deliberately not in config/scheduler-crontab yet — see its own
		// comment on why — until a real banklink debit provider exists.
		// No live aggregator is wired yet (see internal/integrations/
		// banklink's package doc), so this mode only runs under MOCK_MODE,
		// the same guard that keeps mock money out of production
		// everywhere else in this file.
		if os.Getenv("MOCK_MODE") != "true" {
			log.Fatal("collect-d2c-debits: no real banklink debit provider is wired yet — refusing to run outside MOCK_MODE")
		}
		// D2C_SWEEP_AS_OF (YYYY-MM-DD) pretends it is that day, so a demo can
		// reach a predicted payday without waiting for it. Honoured only here,
		// inside the MOCK_MODE guard above.
		asOf := time.Now()
		if raw := os.Getenv("D2C_SWEEP_AS_OF"); raw != "" {
			d, perr := time.Parse("2006-01-02", raw)
			if perr != nil {
				log.Fatal("D2C_SWEEP_AS_OF must be YYYY-MM-DD")
			}
			asOf = d
		}
		results, err := services.SweepD2CCollections(context.Background(), asOf, banklink.NewDemoMock())
		if err != nil {
			log.Fatal("D2C debit collection sweep failed:", err)
		}
		for _, r := range results {
			switch {
			case r.Err != nil:
				log.Printf("D2C collection for advance %s: %v", r.AdvanceID, r.Err)
			case r.Collection != nil:
				log.Printf("D2C collection initiated for advance %s: collection %s", r.AdvanceID, r.Collection.ID)
			}
		}
	default:
		startAPI(cfg.Port)
	}
}

// reviewBusiness is operator output, not application logs: it prints personal
// details to the operator's own terminal. Everything a stranger typed is
// printed with %q so it cannot control that terminal.
func reviewBusiness(ctx context.Context, orgID, decision, reviewer, note string) error {
	svc := services.NewBusinessVerificationService()
	if orgID == "" {
		orgs, err := svc.Pending(ctx)
		if err != nil {
			return err
		}
		fmt.Printf("%d waiting for review\n", len(orgs))
		for _, o := range orgs {
			fmt.Printf("%s  %q\n", o.ID, o.Name)
		}
		return nil
	}
	if decision != "" {
		status, err := svc.Review(ctx, orgID, decision, reviewer, note)
		if err != nil {
			return err
		}
		fmt.Printf("%s is now %s\n", orgID, status)
		return nil
	}
	org, v, err := svc.Get(ctx, orgID)
	if err != nil {
		return err
	}
	fmt.Printf("%s  %q  status: %s\n", org.ID, org.Name, org.VerificationStatus)
	people, err := services.NewEmployerUserService().List(ctx, orgID)
	if err != nil {
		return err
	}
	for _, p := range people {
		state := "NOT confirmed"
		if p.EmailConfirmedAt != nil {
			state = "confirmed"
		}
		fmt.Printf("login: %q (%s, email %s)\n", p.Email, p.Role, state)
	}
	if v == nil {
		fmt.Println("no details sent yet")
		return nil
	}
	fmt.Printf("registered name: %q\ntype: %s\nnumber: %q\naddress: %q\nowner: %q\nphone: %q\nsent: %s\nlast note: %q\n",
		v.LegalName, v.RegistrationType, v.RegistrationNumber, v.Address.String(), v.OwnerName.String(),
		v.OwnerPhone.String(), v.SubmittedAt.Format(time.RFC3339), v.ReviewNote)
	return nil
}

func startAPI(port string) {
	r := api.SetupRouter()

	// Watches for payouts whose bank callback is overdue (see
	// services.StuckPayoutScanner for why this lives in the API process).
	scanCtx, stopScan := context.WithCancel(context.Background())
	defer stopScan()
	go services.NewStuckPayoutScanner(5 * time.Minute).Run(scanCtx)

	srv := &http.Server{
		Addr:         ":" + port,
		Handler:      r,
		ReadTimeout:  15 * time.Second,
		WriteTimeout: 15 * time.Second,
		IdleTimeout:  60 * time.Second,
	}

	go func() {
		log.Printf("Starting API server on port %s", port)
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("listen: %s\n", err)
		}
	}()

	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit
	log.Println("Shutting down API server...")

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if err := srv.Shutdown(ctx); err != nil {
		log.Fatal("Server forced to shutdown:", err)
	}

	log.Println("API server exited gracefully")
}

func startWorker(redisAddr string) {
	srv := asynq.NewServer(
		asynq.RedisClientOpt{
			Addr:     redisAddr,
			Password: os.Getenv("REDIS_PASSWORD"),
		},
		asynq.Config{
			Concurrency: 10,
			Queues: map[string]int{
				"critical": 6,
				"default":  3,
				"low":      1,
			},
		},
	)

	registry := workers.DefaultProviderRegistry()

	mux := asynq.NewServeMux()
	mux.HandleFunc(workers.TypeProcessPayroll, workers.NewPayrollHandler().ProcessPayrollTask)
	mux.HandleFunc(workers.TypeVerifyBVN, workers.NewBVNHandler().ProcessBVNTask)
	mux.HandleFunc(workers.TypeDisburseEWAAdvance, workers.NewEWADisbursementHandler(registry).ProcessEWADisbursementTask)
	mux.HandleFunc(workers.TypeDisburseGrant, workers.NewHardshipGrantDisbursementHandler(registry).ProcessHardshipGrantDisbursementTask)

	log.Println("Worker server starting...")

	stop := make(chan os.Signal, 1)
	signal.Notify(stop, syscall.SIGINT, syscall.SIGTERM)

	go func() {
		if err := srv.Run(mux); err != nil {
			log.Fatalf("could not run worker: %v", err)
		}
	}()

	<-stop
	log.Println("Shutting down worker...")
	srv.Shutdown()
	log.Println("Worker exited gracefully")
}

func envOr(name, def string) string {
	if v := os.Getenv(name); v != "" {
		return v
	}
	return def
}
