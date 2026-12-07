package server

import (
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/alinekoeerad/personal-tech-hub/backend/internal/config"
)

func newTestServer() *Server {
	cfg := config.Config{
		Port:              "8080",
		AppEnv:            "test",
		CORSAllowedOrigin: "http://hub.localhost",
	}
	logger := slog.New(slog.NewJSONHandler(io.Discard, nil))
	return New(cfg, nil, nil, nil, nil, nil, nil, logger)
}

func TestHealthAndSecurityHeaders(t *testing.T) {
	srv := newTestServer()
	handler := srv.Handler()

	for _, path := range []string{"/healthz", "/api/v1/health"} {
		req := httptest.NewRequest(http.MethodGet, path, nil)
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("%s: expected 200, got %d", path, rec.Code)
		}
		if rec.Header().Get("X-Content-Type-Options") != "nosniff" {
			t.Fatalf("%s: missing X-Content-Type-Options header", path)
		}
		if rec.Header().Get("X-Frame-Options") != "DENY" {
			t.Fatalf("%s: missing X-Frame-Options header", path)
		}

		var body healthResponse
		if err := json.NewDecoder(rec.Body).Decode(&body); err != nil {
			t.Fatalf("%s: decode failed: %v", path, err)
		}
		if body.Status != "ok" || body.Version != "2.0.0" {
			t.Fatalf("%s: unexpected payload %+v", path, body)
		}
	}
}

func TestMetricsEndpoint(t *testing.T) {
	srv := newTestServer()
	handler := srv.Handler()

	req := httptest.NewRequest(http.MethodGet, "/metrics", nil)
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("/metrics: expected 200, got %d", rec.Code)
	}
	if !strings.Contains(rec.Body.String(), "pth_up 1") {
		t.Fatalf("/metrics: expected pth_up 1 in response, got %q", rec.Body.String())
	}
}

func TestProtectedRoutesRejectUnauthenticated(t *testing.T) {
	srv := newTestServer()
	handler := srv.Handler()

	routes := []string{
		"/api/v1/auth/me",
		"/api/v1/files",
		"/api/v1/admin/users",
		"/api/v1/admin/files",
		"/api/v1/admin/services",
		"/api/v1/admin/settings",
	}

	for _, path := range routes {
		req := httptest.NewRequest(http.MethodGet, path, nil)
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)

		if rec.Code != http.StatusUnauthorized && rec.Code != http.StatusServiceUnavailable {
			t.Fatalf("%s: expected 401 or 503 when unauthenticated, got %d", path, rec.Code)
		}
	}
}

func TestLoginRateLimiting(t *testing.T) {
	srv := newTestServer()
	handler := srv.Handler()

	for i := 0; i < 15; i++ {
		req := httptest.NewRequest(http.MethodPost, "/api/v1/auth/login", strings.NewReader(`{}`))
		req.RemoteAddr = "10.0.0.42:12345"
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		if rec.Code == http.StatusTooManyRequests {
			t.Fatalf("request %d unexpectedly rate-limited", i+1)
		}
	}

	req := httptest.NewRequest(http.MethodPost, "/api/v1/auth/login", strings.NewReader(`{}`))
	req.RemoteAddr = "10.0.0.42:12345"
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusTooManyRequests {
		t.Fatalf("expected 429 Too Many Requests on 16th attempt, got %d", rec.Code)
	}
}
