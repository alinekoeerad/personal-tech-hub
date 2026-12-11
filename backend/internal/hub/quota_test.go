package hub

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"sync"
	"testing"

	"github.com/alinekoeerad/personal-tech-hub/backend/internal/config"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/quota"
)

func TestHandleReportQuota_UnauthorizedWithoutInternalSecret(t *testing.T) {
	h := NewHandler(nil, nil, config.Config{
		InternalSharedSecret: "super-secret-token",
	}, nil)
	h.tokenStore = quota.NewMemoryStore()

	body := []byte(`{"user_id":"u1","service_id":"s1","prompt_tokens":100,"completion_tokens":50}`)
	req := httptest.NewRequest(http.MethodPost, "/internal/quota/report", bytes.NewReader(body))
	rec := httptest.NewRecorder()

	h.HandleReportQuota(rec, req)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 without X-Internal-Secret, got %d", rec.Code)
	}

	reqBad := httptest.NewRequest(http.MethodPost, "/internal/quota/report", bytes.NewReader(body))
	reqBad.Header.Set("X-Internal-Secret", "wrong-secret")
	recBad := httptest.NewRecorder()

	h.HandleReportQuota(recBad, reqBad)
	if recBad.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 with wrong X-Internal-Secret, got %d", recBad.Code)
	}
}

func TestHandleReportQuota_ConcurrentAtomicIncrement(t *testing.T) {
	store := quota.NewMemoryStore()
	h := NewHandler(nil, nil, config.Config{
		InternalSharedSecret: "super-secret-token",
	}, nil)
	h.tokenStore = store

	const workers = 20
	var wg sync.WaitGroup
	wg.Add(workers)
	for i := 0; i < workers; i++ {
		go func() {
			defer wg.Done()
			payload := []byte(`{"user_id":"alice@example.com","service_id":"svc-llm","prompt_tokens":120,"completion_tokens":80}`)
			req := httptest.NewRequest(http.MethodPost, "/internal/quota/report", bytes.NewReader(payload))
			req.Header.Set("X-Internal-Secret", "super-secret-token")
			rec := httptest.NewRecorder()
			h.HandleReportQuota(rec, req)
			if rec.Code != http.StatusOK {
				t.Errorf("expected 200 OK, got %d: %s", rec.Code, rec.Body.String())
			}
		}()
	}
	wg.Wait()

	// 20 * (120 + 80) = 4000 tokens
	payload := []byte(`{"user_id":"alice@example.com","service_id":"svc-llm","prompt_tokens":0,"completion_tokens":0}`)
	req := httptest.NewRequest(http.MethodPost, "/internal/quota/report", bytes.NewReader(payload))
	req.Header.Set("X-Internal-Secret", "super-secret-token")
	rec := httptest.NewRecorder()
	h.HandleReportQuota(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 OK, got %d", rec.Code)
	}

	var resp struct {
		TotalTokensToday int64 `json:"total_tokens_today"`
	}
	if err := json.NewDecoder(rec.Body).Decode(&resp); err != nil {
		t.Fatalf("decode response: %v", err)
	}
	if resp.TotalTokensToday != 4000 {
		t.Fatalf("expected 4000 total tokens today, got %d", resp.TotalTokensToday)
	}
}

func TestRPMTracker_EnforcesLimit(t *testing.T) {
	rpm := quota.NewRPMTracker()
	for i := 0; i < 3; i++ {
		if !rpm.Allow("svc:user1", 3) {
			t.Fatalf("request %d should be allowed", i+1)
		}
	}
	if rpm.Allow("svc:user1", 3) {
		t.Fatal("4th request within 1m should be rejected")
	}
	_ = context.Background()
}
