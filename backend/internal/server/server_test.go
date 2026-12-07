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

func TestHealthEndpoints(t *testing.T) {
	srv := newTestServer()
	handler := srv.Handler()

	for _, path := range []string{"/healthz", "/api/v1/health"} {
		req := httptest.NewRequest(http.MethodGet, path, nil)
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("%s: expected 200, got %d", path, rec.Code)
		}

		var body healthResponse
		if err := json.NewDecoder(rec.Body).Decode(&body); err != nil {
			t.Fatalf("%s: decode failed: %v", path, err)
		}
		if body.Status != "ok" {
			t.Fatalf("%s: expected status ok, got %q", path, body.Status)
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
