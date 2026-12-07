package telegram

import (
	"strings"
	"testing"

	"github.com/alinekoeerad/personal-tech-hub/backend/internal/monitoring"
)

func TestFormatHealthReport(t *testing.T) {
	snap := monitoring.Snapshot{
		CPUPercent:        18.5,
		RAMPercent:        42.0,
		RAMUsedGB:         3.36,
		RAMTotalGB:        8.00,
		DiskPercent:       31.2,
		UptimeHours:       12.5,
		RunningContainers: 11,
		TotalContainers:   11,
		CollectedAt:       "2026-12-07T19:00:00Z",
	}

	msg := FormatHealthReport(snap)
	for _, want := range []string{"CPU: 18.5%", "RAM: 42.0%", "Disk: 31.2%", "Containers: 11 / 11 running"} {
		if !strings.Contains(msg, want) {
			t.Fatalf("expected %q in report, got:\n%s", want, msg)
		}
	}
}
