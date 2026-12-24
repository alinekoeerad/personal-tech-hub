package server

import (
	"encoding/json"
	"fmt"
	"log/slog"
	"net/http"
	"sync/atomic"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/alinekoeerad/personal-tech-hub/backend/internal/audit"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/auth"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/backup"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/config"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/dockerops"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/files"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/hub"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/monitoring"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/portfolio"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/ratelimit"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/recruiter"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/services"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/settings"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/storage"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/telegram"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/users"
)

// Server wraps HTTP routing, metrics, and all core dependencies.
type Server struct {
	cfg          config.Config
	logger       *slog.Logger
	pool         *pgxpool.Pool
	storage      *storage.Client
	docker       *dockerops.Client
	mon          *monitoring.Service
	tgBot        *telegram.Bot
	backupSvc    *backup.Service
	mux          *http.ServeMux
	startedAt    time.Time
	requestCount atomic.Uint64
}

type healthResponse struct {
	Status    string `json:"status"`
	Service   string `json:"service"`
	Version   string `json:"version"`
	Env       string `json:"env"`
	Timestamp string `json:"timestamp"`
}

// New constructs a configured HTTP server with Sprint 1–4 endpoints.
func New(
	cfg config.Config,
	pool *pgxpool.Pool,
	storageClient *storage.Client,
	dockerClient *dockerops.Client,
	monSvc *monitoring.Service,
	tgBot *telegram.Bot,
	backupSvc *backup.Service,
	logger *slog.Logger,
) *Server {
	s := &Server{
		cfg:       cfg,
		logger:    logger,
		pool:      pool,
		storage:   storageClient,
		docker:    dockerClient,
		mon:       monSvc,
		tgBot:     tgBot,
		backupSvc: backupSvc,
		mux:       http.NewServeMux(),
		startedAt: time.Now().UTC(),
	}
	s.registerRoutes()
	return s
}

// Handler returns the root HTTP handler wrapped with middleware.
func (s *Server) Handler() http.Handler {
	return s.withMiddleware(s.mux)
}

func (s *Server) registerRoutes() {
	s.mux.HandleFunc("GET /healthz", s.handleHealth)
	s.mux.HandleFunc("GET /api/v1/health", s.handleHealth)
	s.mux.HandleFunc("GET /metrics", s.handleMetrics)

	authLimiter := ratelimit.New(15, 5*time.Minute)
	authHandler := auth.NewHandler(s.pool, s.cfg, s.logger)
	s.mux.HandleFunc("POST /api/v1/auth/login", authLimiter.Middleware(authHandler.HandleLogin))
	s.mux.HandleFunc("POST /api/v1/auth/2fa/setup", authHandler.Handle2FASetup)
	s.mux.HandleFunc("POST /api/v1/auth/2fa/enable", authLimiter.Middleware(authHandler.Handle2FAEnable))
	s.mux.HandleFunc("POST /api/v1/auth/2fa/verify", authLimiter.Middleware(authHandler.Handle2FAVerify))
	s.mux.HandleFunc("POST /api/v1/auth/logout", authHandler.HandleLogout)
	s.mux.HandleFunc("GET /api/v1/auth/me", authHandler.RequireAuth(authHandler.HandleMe))
	s.mux.HandleFunc("POST /api/v1/auth/revoke-all", authHandler.RequireAuth(authHandler.HandleRevokeAllSessions))
	s.mux.HandleFunc("POST /api/v1/auth/change-password", authHandler.RequireAuth(authHandler.HandleChangePassword))

	usersHandler := users.NewHandler(s.pool, s.logger)
	s.mux.HandleFunc("GET /api/v1/admin/users", authHandler.RequireAdmin(usersHandler.HandleList))
	s.mux.HandleFunc("POST /api/v1/admin/users", authHandler.RequireAdmin(usersHandler.HandleCreate))
	s.mux.HandleFunc("PATCH /api/v1/admin/users/{id}", authHandler.RequireAdmin(usersHandler.HandleUpdate))
	s.mux.HandleFunc("POST /api/v1/admin/users/{id}/revoke-sessions", authHandler.RequireAdmin(usersHandler.HandleRevokeSessions))

	filesHandler := files.NewHandler(s.pool, s.storage, s.logger)
	s.mux.HandleFunc("GET /api/v1/admin/files", authHandler.RequireAdmin(filesHandler.HandleAdminList))
	s.mux.HandleFunc("POST /api/v1/admin/files/upload", authHandler.RequireAdmin(filesHandler.HandleAdminUpload))
	s.mux.HandleFunc("DELETE /api/v1/admin/files/{id}", authHandler.RequireAdmin(filesHandler.HandleAdminDelete))
	s.mux.HandleFunc("POST /api/v1/admin/files/{id}/acl", authHandler.RequireAdmin(filesHandler.HandleAdminGrantACL))
	s.mux.HandleFunc("DELETE /api/v1/admin/files/{id}/acl/{userId}", authHandler.RequireAdmin(filesHandler.HandleAdminRevokeACL))

	s.mux.HandleFunc("GET /api/v1/files", authHandler.RequireAuth(filesHandler.HandleUserList))
	s.mux.HandleFunc("GET /api/v1/files/{id}/download", authHandler.RequireAuth(filesHandler.HandleDownload))

	servicesHandler := services.NewHandler(s.pool, s.docker, s.logger)
	s.mux.HandleFunc("GET /api/v1/admin/services", authHandler.RequireAdmin(servicesHandler.HandleList))
	s.mux.HandleFunc("POST /api/v1/admin/services", authHandler.RequireAdmin(servicesHandler.HandleCreate))
	s.mux.HandleFunc("GET /api/v1/admin/services/{id}", authHandler.RequireAdmin(servicesHandler.HandleGet))
	s.mux.HandleFunc("PATCH /api/v1/admin/services/{id}", authHandler.RequireAdmin(servicesHandler.HandleUpdate))
	s.mux.HandleFunc("DELETE /api/v1/admin/services/{id}", authHandler.RequireAdmin(servicesHandler.HandleDelete))
	s.mux.HandleFunc("POST /api/v1/admin/services/{id}/acl", authHandler.RequireAdmin(servicesHandler.HandleGrantACL))
	s.mux.HandleFunc("DELETE /api/v1/admin/services/{id}/acl/{userId}", authHandler.RequireAdmin(servicesHandler.HandleRevokeACL))
	s.mux.HandleFunc("POST /api/v1/admin/services/{id}/container/{action}", authHandler.RequireAdmin(servicesHandler.HandleContainerAction))
	s.mux.HandleFunc("GET /api/v1/admin/services/{id}/logs", authHandler.RequireAdmin(servicesHandler.HandleLogs))

	if s.mon != nil {
		s.mux.HandleFunc("GET /api/v1/admin/monitoring/overview", authHandler.RequireAdmin(s.mon.HandleOverview))
		s.mux.HandleFunc("GET /api/v1/admin/monitoring/history", authHandler.RequireAdmin(s.mon.HandleHistory))
		s.mux.HandleFunc("GET /api/v1/admin/monitoring/rules", authHandler.RequireAdmin(s.mon.HandleListRules))
		s.mux.HandleFunc("PATCH /api/v1/admin/monitoring/rules/{metric}", authHandler.RequireAdmin(s.mon.HandleUpdateRule))
	}
	if s.tgBot != nil {
		s.mux.HandleFunc("POST /api/v1/admin/monitoring/telegram/test", authHandler.RequireAdmin(s.tgBot.HandleTestReport))
	}
	if s.pool != nil {
		s.mux.HandleFunc("GET /api/v1/admin/audit", authHandler.RequireAdmin(audit.HandleAdminList(s.pool)))
	}
	if s.backupSvc != nil {
		s.mux.HandleFunc("GET /api/v1/admin/backups", authHandler.RequireAdmin(s.backupSvc.HandleList))
		s.mux.HandleFunc("POST /api/v1/admin/backups/run", authHandler.RequireAdmin(s.backupSvc.HandleRun))
		s.mux.HandleFunc("GET /api/v1/admin/backups/{id}/download", authHandler.RequireAdmin(s.backupSvc.HandleDownload))
	}
	settingsHandler := settings.NewHandler(s.pool, s.logger)
	s.mux.HandleFunc("GET /api/v1/admin/settings", authHandler.RequireAdmin(settingsHandler.HandleList))
	s.mux.HandleFunc("PUT /api/v1/admin/settings/{key}", authHandler.RequireAdmin(settingsHandler.HandleUpdate))

	recHandler := recruiter.NewHandler(s.pool, s.cfg, s.logger)
	s.mux.HandleFunc("POST /api/v1/auth/recruiter-pass", authLimiter.Middleware(recHandler.HandleExchange))
	s.mux.HandleFunc("GET /api/v1/admin/recruiter-passes", authHandler.RequireAdmin(recHandler.HandleAdminList))
	s.mux.HandleFunc("POST /api/v1/admin/recruiter-passes", authHandler.RequireAdmin(recHandler.HandleAdminCreate))
	s.mux.HandleFunc("POST /api/v1/admin/recruiter-passes/{id}/revoke", authHandler.RequireAdmin(recHandler.HandleAdminRevoke))

	hubHandler := hub.NewHandler(s.pool, s.docker, s.cfg, s.logger)
	s.mux.HandleFunc("GET /internal/auth/verify", hubHandler.HandleForwardAuth)
	s.mux.HandleFunc("POST /internal/quota/report", hubHandler.HandleReportQuota)
	s.mux.HandleFunc("GET /api/v1/hub/verify", hubHandler.HandleForwardAuth)
	s.mux.HandleFunc("GET /api/v1/hub/apps", hubHandler.HandlePortalApps)
	s.mux.HandleFunc("GET /api/v1/admin/services/{id}/secrets", authHandler.RequireAdmin(hubHandler.HandleListSecrets))
	s.mux.HandleFunc("PUT /api/v1/admin/services/{id}/secrets", authHandler.RequireAdmin(hubHandler.HandleUpsertSecret))
	s.mux.HandleFunc("DELETE /api/v1/admin/services/{id}/secrets/{key}", authHandler.RequireAdmin(hubHandler.HandleDeleteSecret))
	s.mux.HandleFunc("GET /api/v1/admin/services/{id}/quotas", authHandler.RequireAdmin(hubHandler.HandleListQuotas))
	s.mux.HandleFunc("POST /api/v1/admin/services/{id}/quotas", authHandler.RequireAdmin(hubHandler.HandleUpsertQuota))
	s.mux.HandleFunc("POST /api/v1/admin/services/{id}/redeploy", authHandler.RequireAdmin(hubHandler.HandleRedeploy))

	portfolioHandler := portfolio.NewHandler(s.pool, s.storage, s.cfg, s.logger)
	if s.tgBot != nil {
		portfolioHandler.SetNotifier(s.tgBot)
	}
	s.mux.HandleFunc("GET /api/v1/public/portfolio", portfolioHandler.HandlePublicPortfolio)
	s.mux.HandleFunc("GET /api/v1/public/theme", portfolioHandler.HandlePublicTheme)
	s.mux.HandleFunc("GET /api/v1/public/projects/{slug}", portfolioHandler.HandlePublicProjectBySlug)
	s.mux.HandleFunc("POST /api/v1/public/projects/{slug}/request-access", authLimiter.Middleware(portfolioHandler.HandlePublicCreateAccessRequest))
	s.mux.HandleFunc("GET /api/v1/public/avatar", portfolioHandler.HandlePublicAvatar)
	s.mux.HandleFunc("GET /api/v1/public/logo", portfolioHandler.HandlePublicLogo)
	s.mux.HandleFunc("GET /api/v1/public/resume", portfolioHandler.HandlePublicResume)
	s.mux.HandleFunc("GET /api/v1/public/media/{id}", portfolioHandler.HandlePublicMedia)
	s.mux.HandleFunc("GET /api/v1/public/entries/{id}/image", portfolioHandler.HandlePublicEntryImage)
	s.mux.HandleFunc("PUT /api/v1/admin/content/profile", authHandler.RequireAdmin(portfolioHandler.HandleUpdateProfile))
	s.mux.HandleFunc("PUT /api/v1/admin/content/theme", authHandler.RequireAdmin(portfolioHandler.HandleAdminUpdateTheme))
	s.mux.HandleFunc("POST /api/v1/admin/content/avatar", authHandler.RequireAdmin(portfolioHandler.HandleUploadAvatar))
	s.mux.HandleFunc("DELETE /api/v1/admin/content/avatar", authHandler.RequireAdmin(portfolioHandler.HandleDeleteAvatar))
	s.mux.HandleFunc("POST /api/v1/admin/content/logo", authHandler.RequireAdmin(portfolioHandler.HandleUploadLogo))
	s.mux.HandleFunc("DELETE /api/v1/admin/content/logo", authHandler.RequireAdmin(portfolioHandler.HandleDeleteLogo))
	s.mux.HandleFunc("POST /api/v1/admin/content/resume", authHandler.RequireAdmin(portfolioHandler.HandleUploadResume))
	s.mux.HandleFunc("GET /api/v1/admin/content/resume-draft", authHandler.RequireAdmin(portfolioHandler.HandleAdminGetResumeDraft))
	s.mux.HandleFunc("PUT /api/v1/admin/content/resume-draft", authHandler.RequireAdmin(portfolioHandler.HandleAdminUpdateResumeDraft))
	s.mux.HandleFunc("POST /api/v1/admin/content/resume-translate", authHandler.RequireAdmin(portfolioHandler.HandleAdminTranslateResume))
	s.mux.HandleFunc("POST /api/v1/admin/content/entries", authHandler.RequireAdmin(portfolioHandler.HandleCreateEntry))
	s.mux.HandleFunc("PUT /api/v1/admin/content/entries/{id}", authHandler.RequireAdmin(portfolioHandler.HandleUpdateEntry))
	s.mux.HandleFunc("DELETE /api/v1/admin/content/entries/{id}", authHandler.RequireAdmin(portfolioHandler.HandleDeleteEntry))
	s.mux.HandleFunc("POST /api/v1/admin/content/entries/{id}/image", authHandler.RequireAdmin(portfolioHandler.HandleUploadEntryImage))
	s.mux.HandleFunc("DELETE /api/v1/admin/content/entries/{id}/image", authHandler.RequireAdmin(portfolioHandler.HandleDeleteEntryImage))
	s.mux.HandleFunc("GET /api/v1/admin/content/projects", authHandler.RequireAdmin(portfolioHandler.HandleAdminListProjects))
	s.mux.HandleFunc("PUT /api/v1/admin/content/projects/{id}", authHandler.RequireAdmin(portfolioHandler.HandleAdminUpdateProject))
	s.mux.HandleFunc("POST /api/v1/admin/content/projects/{id}/import-github", authHandler.RequireAdmin(portfolioHandler.HandleAdminImportGitHub))
	s.mux.HandleFunc("POST /api/v1/admin/content/projects/{serviceId}/media", authHandler.RequireAdmin(portfolioHandler.HandleUploadProjectMedia))
	s.mux.HandleFunc("PATCH /api/v1/admin/content/media/{id}", authHandler.RequireAdmin(portfolioHandler.HandleUpdateMedia))
	s.mux.HandleFunc("DELETE /api/v1/admin/content/media/{id}", authHandler.RequireAdmin(portfolioHandler.HandleDeleteMedia))
	s.mux.HandleFunc("GET /api/v1/admin/access-requests", authHandler.RequireAdmin(portfolioHandler.HandleAdminListAccessRequests))
	s.mux.HandleFunc("POST /api/v1/admin/access-requests/{id}/approve", authHandler.RequireAdmin(portfolioHandler.HandleAdminApproveAccessRequest))
	s.mux.HandleFunc("POST /api/v1/admin/access-requests/{id}/reject", authHandler.RequireAdmin(portfolioHandler.HandleAdminRejectAccessRequest))
	s.mux.HandleFunc("GET /api/v1/public/garage", portfolioHandler.HandlePublicListGarage)
	s.mux.HandleFunc("GET /api/v1/public/garage-media/{id}", portfolioHandler.HandlePublicGarageMedia)
	s.mux.HandleFunc("GET /api/v1/public/garage/{id}/cover", portfolioHandler.HandlePublicGarageCover)
	s.mux.HandleFunc("GET /api/v1/public/garage/{slug}", portfolioHandler.HandlePublicGetGaragePost)
	s.mux.HandleFunc("GET /api/v1/admin/content/garage", authHandler.RequireAdmin(portfolioHandler.HandleAdminListGarage))
	s.mux.HandleFunc("POST /api/v1/admin/content/garage", authHandler.RequireAdmin(portfolioHandler.HandleAdminCreateGaragePost))
	s.mux.HandleFunc("PUT /api/v1/admin/content/garage/{id}", authHandler.RequireAdmin(portfolioHandler.HandleAdminUpdateGaragePost))
	s.mux.HandleFunc("DELETE /api/v1/admin/content/garage/{id}", authHandler.RequireAdmin(portfolioHandler.HandleAdminDeleteGaragePost))
	s.mux.HandleFunc("POST /api/v1/admin/content/garage/{id}/cover", authHandler.RequireAdmin(portfolioHandler.HandleAdminUploadGarageCover))
	s.mux.HandleFunc("DELETE /api/v1/admin/content/garage/{id}/cover", authHandler.RequireAdmin(portfolioHandler.HandleAdminDeleteGarageCover))
	s.mux.HandleFunc("POST /api/v1/admin/content/garage/{id}/media", authHandler.RequireAdmin(portfolioHandler.HandleAdminUploadGarageMedia))
	s.mux.HandleFunc("DELETE /api/v1/admin/content/garage-media/{id}", authHandler.RequireAdmin(portfolioHandler.HandleAdminDeleteGarageMedia))
}

func (s *Server) handleHealth(w http.ResponseWriter, _ *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)

	payload := healthResponse{
		Status:    "ok",
		Service:   "personal-tech-hub-core",
		Version:   "3.0.0",
		Env:       s.cfg.AppEnv,
		Timestamp: time.Now().UTC().Format(time.RFC3339),
	}
	_ = json.NewEncoder(w).Encode(payload)
}

func (s *Server) handleMetrics(w http.ResponseWriter, _ *http.Request) {
	w.Header().Set("Content-Type", "text/plain; version=0.0.4; charset=utf-8")
	w.WriteHeader(http.StatusOK)

	uptime := time.Since(s.startedAt).Seconds()
	reqs := s.requestCount.Load()

	_, _ = fmt.Fprintf(w,
		"# HELP pth_up Whether the Personal Tech Hub Go Core is up.\n"+
			"# TYPE pth_up gauge\n"+
			"pth_up 1\n"+
			"# HELP pth_http_requests_total Total HTTP requests handled.\n"+
			"# TYPE pth_http_requests_total counter\n"+
			"pth_http_requests_total %d\n"+
			"# HELP pth_uptime_seconds Server uptime in seconds.\n"+
			"# TYPE pth_uptime_seconds gauge\n"+
			"pth_uptime_seconds %.3f\n",
		reqs, uptime,
	)
}

func (s *Server) withMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		s.requestCount.Add(1)

		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Access-Control-Allow-Origin", s.cfg.CORSAllowedOrigin)
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
		w.Header().Set("Access-Control-Allow-Credentials", "true")

		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}

		start := time.Now()
		next.ServeHTTP(w, r)

		if s.logger != nil {
			s.logger.Info("http_request",
				"method", r.Method,
				"path", r.URL.Path,
				"duration_ms", time.Since(start).Milliseconds(),
			)
		}
	})
}
