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
	for _, want := range []string{
		"🟢",
		"Personal Tech Hub — Health Report",
		"18.5%",
		"42.0%",
		"31.2%",
		"11 / 11 running",
		"▓",
		"░",
	} {
		if !strings.Contains(msg, want) {
			t.Fatalf("expected %q in report, got:\n%s", want, msg)
		}
	}

	alert := FormatAlert("cpu", 92.4, 85.0)
	for _, want := range []string{"🚨", "CPU", "92.4%", "85.0%"} {
		if !strings.Contains(alert, want) {
			t.Fatalf("expected %q in alert, got:\n%s", want, alert)
		}
	}
}
