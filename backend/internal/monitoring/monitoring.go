package monitoring

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/alinekoeerad/personal-tech-hub/backend/internal/audit"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/auth"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/config"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/dockerops"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/httpx"
)

// Snapshot represents a point-in-time summary of VPS and container health.
type Snapshot struct {
	CPUPercent        float64 `json:"cpu_percent"`
	RAMPercent        float64 `json:"ram_percent"`
	RAMUsedGB         float64 `json:"ram_used_gb"`
	RAMTotalGB        float64 `json:"ram_total_gb"`
	DiskPercent       float64 `json:"disk_percent"`
	UptimeHours       float64 `json:"uptime_hours"`
	RunningContainers int     `json:"running_containers"`
	TotalContainers   int     `json:"total_containers"`
	GrafanaURL        string  `json:"grafana_url"`
	CollectedAt       string  `json:"collected_at"`
}

// AlertRule represents a configurable threshold rule in PostgreSQL.
type AlertRule struct {
	MetricName      string     `json:"metric_name"`
	ThresholdValue  float64    `json:"threshold_value"`
	IsEnabled       bool       `json:"is_enabled"`
	CooldownMinutes int        `json:"cooldown_minutes"`
	LastTriggeredAt *time.Time `json:"last_triggered_at,omitempty"`
}

// Service queries Prometheus, Docker Socket Proxy, and alert_rules.
type Service struct {
	pool       *pgxpool.Pool
	docker     *dockerops.Client
	cfg        config.Config
	logger     *slog.Logger
	httpClient *http.Client
}

// NewService constructs a monitoring Service.
func NewService(pool *pgxpool.Pool, docker *dockerops.Client, cfg config.Config, logger *slog.Logger) *Service {
	return &Service{
		pool:       pool,
		docker:     docker,
		cfg:        cfg,
		logger:     logger,
		httpClient: &http.Client{Timeout: 5 * time.Second},
	}
}

type promResponse struct {
	Status string `json:"status"`
	Data   struct {
		Result []struct {
			Value [2]any `json:"value"`
		} `json:"result"`
	} `json:"data"`
}

func (s *Service) queryScalar(ctx context.Context, expr string) float64 {
	endpoint := fmt.Sprintf("%s/api/v1/query?query=%s", strings.TrimRight(s.cfg.PrometheusURL, "/"), url.QueryEscape(expr))
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return 0
	}

	resp, err := s.httpClient.Do(req)
	if err != nil {
		return 0
	}
	defer func() { _ = resp.Body.Close() }()

	var parsed promResponse
	if err := json.NewDecoder(resp.Body).Decode(&parsed); err != nil {
		return 0
	}
	if len(parsed.Data.Result) == 0 {
		return 0
	}
	valStr, ok := parsed.Data.Result[0].Value[1].(string)
	if !ok {
		return 0
	}
	val, err := strconv.ParseFloat(valStr, 64)
	if err != nil {
		return 0
	}
	return val
}

// CollectSnapshot gathers live host metrics from Prometheus and container counts from Docker Proxy.
func (s *Service) CollectSnapshot(ctx context.Context) Snapshot {
	cpu := s.queryScalar(ctx, `100 - (avg(rate(node_cpu_seconds_total{mode="idle"}[2m])) * 100)`)
	ramTotal := s.queryScalar(ctx, `node_memory_MemTotal_bytes`)
	ramAvail := s.queryScalar(ctx, `node_memory_MemAvailable_bytes`)
	disk := s.queryScalar(ctx, `(1 - (node_filesystem_avail_bytes{mountpoint="/"} / node_filesystem_size_bytes{mountpoint="/"})) * 100`)
	uptimeSec := s.queryScalar(ctx, `node_time_seconds - node_boot_time_seconds`)

	var ramPct, ramUsedGB, ramTotalGB float64
	if ramTotal > 0 {
		used := ramTotal - ramAvail
		ramPct = (used / ramTotal) * 100
		ramUsedGB = used / (1024 * 1024 * 1024)
		ramTotalGB = ramTotal / (1024 * 1024 * 1024)
	}

	var running, total int
	if s.docker != nil {
		if list, err := s.docker.ListContainers(ctx); err == nil {
			total = len(list)
			for _, c := range list {
				if c.State == "running" {
					running++
				}
			}
		}
	}

	return Snapshot{
		CPUPercent:        round1(cpu),
		RAMPercent:        round1(ramPct),
		RAMUsedGB:         round2(ramUsedGB),
		RAMTotalGB:        round2(ramTotalGB),
		DiskPercent:       round1(disk),
		UptimeHours:       round1(uptimeSec / 3600),
		RunningContainers: running,
		TotalContainers:   total,
		GrafanaURL:        s.cfg.GrafanaPublicURL,
		CollectedAt:       time.Now().UTC().Format(time.RFC3339),
	}
}

// HandleOverview returns live host and container metrics.
func (s *Service) HandleOverview(w http.ResponseWriter, r *http.Request) {
	snap := s.CollectSnapshot(r.Context())
	httpx.WriteJSON(w, http.StatusOK, map[string]any{
		"overview":            snap,
		"telegram_configured": s.cfg.TelegramBotToken != "" && s.cfg.TelegramAdminChatID != "",
	})
}

// HandleListRules returns all configured alert rules.
func (s *Service) HandleListRules(w http.ResponseWriter, r *http.Request) {
	rows, err := s.pool.Query(r.Context(), `
		SELECT metric_name, threshold_value, is_enabled, cooldown_minutes, last_triggered_at
		FROM alert_rules
		ORDER BY metric_name ASC
	`)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to load alert rules")
		return
	}
	defer rows.Close()

	rules := make([]AlertRule, 0)
	for rows.Next() {
		var rule AlertRule
		if err := rows.Scan(&rule.MetricName, &rule.ThresholdValue, &rule.IsEnabled, &rule.CooldownMinutes, &rule.LastTriggeredAt); err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, "failed to read alert rule")
			return
		}
		rules = append(rules, rule)
	}

	httpx.WriteJSON(w, http.StatusOK, map[string]any{"rules": rules})
}

type updateRuleRequest struct {
	ThresholdValue  *float64 `json:"threshold_value"`
	IsEnabled       *bool    `json:"is_enabled"`
	CooldownMinutes *int     `json:"cooldown_minutes"`
}

// HandleUpdateRule updates threshold, enabled status, or cooldown for an alert rule.
func (s *Service) HandleUpdateRule(w http.ResponseWriter, r *http.Request) {
	actor, _ := auth.CurrentUser(r.Context())
	metric := r.PathValue("metric")

	var req updateRuleRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	if req.ThresholdValue != nil {
		if _, err := s.pool.Exec(r.Context(), `
			UPDATE alert_rules SET threshold_value = $1, updated_at = NOW() WHERE metric_name = $2
		`, *req.ThresholdValue, metric); err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, "failed to update threshold")
			return
		}
	}
	if req.IsEnabled != nil {
		if _, err := s.pool.Exec(r.Context(), `
			UPDATE alert_rules SET is_enabled = $1, updated_at = NOW() WHERE metric_name = $2
		`, *req.IsEnabled, metric); err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, "failed to update rule status")
			return
		}
	}
	if req.CooldownMinutes != nil && *req.CooldownMinutes > 0 {
		if _, err := s.pool.Exec(r.Context(), `
			UPDATE alert_rules SET cooldown_minutes = $1, updated_at = NOW() WHERE metric_name = $2
		`, *req.CooldownMinutes, metric); err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, "failed to update cooldown")
			return
		}
	}

	audit.Record(r.Context(), s.pool, s.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "ALERT_RULE_UPDATED",
		TargetType:  "alert_rule",
		TargetID:    metric,
		IPAddress:   httpx.ClientIP(r),
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "updated"})
}

func round1(v float64) float64 {
	if v < 0 {
		return 0
	}
	return float64(int(v*10+0.5)) / 10
}

func round2(v float64) float64 {
	if v < 0 {
		return 0
	}
	return float64(int(v*100+0.5)) / 100
}
