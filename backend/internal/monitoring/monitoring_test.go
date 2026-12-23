package monitoring

import (
	"context"
	"testing"
	"time"

	"github.com/alinekoeerad/personal-tech-hub/backend/internal/config"
)

func TestHistoryRingBufferFiltering(t *testing.T) {
	svc := NewService(nil, nil, config.Config{}, nil)
	now := time.Now().UTC().Unix()

	svc.appendHistoryPoint(HistoryPoint{Timestamp: now - 3600, CPU: 10, RAM: 20, Disk: 30})
	svc.appendHistoryPoint(HistoryPoint{Timestamp: now - 300, CPU: 15, RAM: 25, Disk: 31})
	svc.appendHistoryPoint(HistoryPoint{Timestamp: now - 60, CPU: 20, RAM: 30, Disk: 32})

	recent := svc.historySince(now - 900)
	if len(recent) != 2 {
		t.Fatalf("expected 2 recent points, got %d", len(recent))
	}
	if recent[0].CPU != 15 || recent[1].CPU != 20 {
		t.Fatalf("unexpected points returned: %+v", recent)
	}
}

func TestCollectSnapshotFallbackWithoutPrometheus(t *testing.T) {
	cfg := config.Config{
		AppEnv:           "production",
		PrometheusURL:    "http://127.0.0.1:1",
		GrafanaPublicURL: "http://grafana.localhost",
	}
	svc := NewService(nil, nil, cfg, nil)

	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()

	snap := svc.CollectSnapshot(ctx)
	if snap.GrafanaURL != "" {
		t.Fatalf("expected localhost GrafanaURL to be hidden in production, got %q", snap.GrafanaURL)
	}
	if snap.TotalContainers != 5 {
		t.Fatalf("expected 5 probed local service slots when Docker proxy is nil, got %d", snap.TotalContainers)
	}
}
