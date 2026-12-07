package server

import (
	"encoding/json"
	"fmt"
	"log/slog"
	"net/http"
	"sync/atomic"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/alinekoeerad/personal-tech-hub/backend/internal/auth"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/config"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/users"
)

// Server wraps HTTP routing, metrics, database pool, and runtime configuration.
type Server struct {
	cfg          config.Config
	logger       *slog.Logger
	pool         *pgxpool.Pool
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

// New constructs a configured HTTP server with Sprint 1 auth and user provisioning endpoints.
func New(cfg config.Config, pool *pgxpool.Pool, logger *slog.Logger) *Server {
	s := &Server{
		cfg:       cfg,
		logger:    logger,
		pool:      pool,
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

	authHandler := auth.NewHandler(s.pool, s.cfg, s.logger)
	s.mux.HandleFunc("POST /api/v1/auth/login", authHandler.HandleLogin)
	s.mux.HandleFunc("POST /api/v1/auth/2fa/setup", authHandler.Handle2FASetup)
	s.mux.HandleFunc("POST /api/v1/auth/2fa/enable", authHandler.Handle2FAEnable)
	s.mux.HandleFunc("POST /api/v1/auth/2fa/verify", authHandler.Handle2FAVerify)
	s.mux.HandleFunc("POST /api/v1/auth/logout", authHandler.HandleLogout)
	s.mux.HandleFunc("GET /api/v1/auth/me", authHandler.RequireAuth(authHandler.HandleMe))
	s.mux.HandleFunc("POST /api/v1/auth/revoke-all", authHandler.RequireAuth(authHandler.HandleRevokeAllSessions))
	s.mux.HandleFunc("POST /api/v1/auth/change-password", authHandler.RequireAuth(authHandler.HandleChangePassword))

	usersHandler := users.NewHandler(s.pool, s.logger)
	s.mux.HandleFunc("GET /api/v1/admin/users", authHandler.RequireAdmin(usersHandler.HandleList))
	s.mux.HandleFunc("POST /api/v1/admin/users", authHandler.RequireAdmin(usersHandler.HandleCreate))
	s.mux.HandleFunc("PATCH /api/v1/admin/users/{id}", authHandler.RequireAdmin(usersHandler.HandleUpdate))
	s.mux.HandleFunc("POST /api/v1/admin/users/{id}/revoke-sessions", authHandler.RequireAdmin(usersHandler.HandleRevokeSessions))
}

func (s *Server) handleHealth(w http.ResponseWriter, _ *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)

	payload := healthResponse{
		Status:    "ok",
		Service:   "personal-tech-hub-core",
		Version:   "0.2.0-sprint1",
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
