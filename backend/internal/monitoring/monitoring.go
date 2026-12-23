package monitoring

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"net"
	"net/http"
	"net/url"
	"sort"
	"strconv"
	"strings"
	"sync"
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

// HistoryPoint represents one timestamped telemetry sample across CPU, RAM, and Disk.
type HistoryPoint struct {
	Timestamp int64   `json:"ts"`
	CPU       float64 `json:"cpu"`
	RAM       float64 `json:"ram"`
	Disk      float64 `json:"disk"`
}

// AlertRule represents a configurable threshold rule in PostgreSQL.
type AlertRule struct {
	MetricName      string     `json:"metric_name"`
	ThresholdValue  float64    `json:"threshold_value"`
	IsEnabled       bool       `json:"is_enabled"`
	CooldownMinutes int        `json:"cooldown_minutes"`
	LastTriggeredAt *time.Time `json:"last_triggered_at,omitempty"`
}

// Service queries Prometheus, Docker Socket Proxy, native Linux stats, and alert_rules.
type Service struct {
	pool         *pgxpool.Pool
	docker       *dockerops.Client
	cfg          config.Config
	logger       *slog.Logger
	httpClient   *http.Client
	startedAt    time.Time
	mu           sync.RWMutex
	history      []HistoryPoint
	lastCPUTotal uint64
	lastCPUIdle  uint64
	lastCPUPct   float64
}

// NewService constructs a monitoring Service.
func NewService(pool *pgxpool.Pool, docker *dockerops.Client, cfg config.Config, logger *slog.Logger) *Service {
	tot, idle, _ := readCPUTicks()
	return &Service{
		pool:         pool,
		docker:       docker,
		cfg:          cfg,
		logger:       logger,
		httpClient:   &http.Client{Timeout: 5 * time.Second},
		startedAt:    time.Now().UTC(),
		lastCPUTotal: tot,
		lastCPUIdle:  idle,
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

type promRangeResponse struct {
	Status string `json:"status"`
	Data   struct {
		Result []struct {
			Values [][2]any `json:"values"`
		} `json:"result"`
	} `json:"data"`
}

func (s *Service) queryRange(ctx context.Context, expr string, start, end time.Time, stepSeconds int) map[int64]float64 {
	out := make(map[int64]float64)
	endpoint := fmt.Sprintf(
		"%s/api/v1/query_range?query=%s&start=%d&end=%d&step=%ds",
		strings.TrimRight(s.cfg.PrometheusURL, "/"),
		url.QueryEscape(expr),
		start.Unix(),
		end.Unix(),
		stepSeconds,
	)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return out
	}

	resp, err := s.httpClient.Do(req)
	if err != nil {
		return out
	}
	defer func() { _ = resp.Body.Close() }()

	var parsed promRangeResponse
	if err := json.NewDecoder(resp.Body).Decode(&parsed); err != nil {
		return out
	}
	if len(parsed.Data.Result) == 0 {
		return out
	}
	for _, pair := range parsed.Data.Result[0].Values {
		tsFloat, okTs := pair[0].(float64)
		valStr, okVal := pair[1].(string)
		if !okTs || !okVal {
			continue
		}
		val, err := strconv.ParseFloat(valStr, 64)
		if err != nil {
			continue
		}
		out[int64(tsFloat)] = round1(val)
	}
	return out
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

// CollectSnapshot gathers live host metrics from Prometheus (with native Linux fallback) and container/service counts.
func (s *Service) CollectSnapshot(ctx context.Context) Snapshot {
	cpu := s.queryScalar(ctx, `100 - (avg(rate(node_cpu_seconds_total{mode="idle"}[2m])) * 100)`)
	ramTotal := s.queryScalar(ctx, `node_memory_MemTotal_bytes`)
	ramAvail := s.queryScalar(ctx, `node_memory_MemAvailable_bytes`)
	disk := s.queryScalar(ctx, `(1 - (node_filesystem_avail_bytes{mountpoint="/"} / node_filesystem_size_bytes{mountpoint="/"})) * 100`)
	uptimeSec := s.queryScalar(ctx, `node_time_seconds - node_boot_time_seconds`)

	var ramPct, ramUsedGB, ramTotalGB, uptimeHours float64
	if ramTotal > 0 {
		used := ramTotal - ramAvail
		ramPct = (used / ramTotal) * 100
		ramUsedGB = used / (1024 * 1024 * 1024)
		ramTotalGB = ramTotal / (1024 * 1024 * 1024)
		uptimeHours = uptimeSec / 3600
	} else {
		cpu = s.sampleNativeCPU()
		if usedBytes, totalBytes := readMemoryBytes(); totalBytes > 0 {
			ramPct = (usedBytes / totalBytes) * 100
			ramUsedGB = usedBytes / (1024 * 1024 * 1024)
			ramTotalGB = totalBytes / (1024 * 1024 * 1024)
		}
		disk = readDiskPercent()
		uptimeHours = readUptimeHours(s.startedAt)
	}

	var running, total int
	dockerOK := false
	if s.docker != nil {
		if list, err := s.docker.ListContainers(ctx); err == nil {
			dockerOK = true
			var pthRunning, pthTotal int
			for _, c := range list {
				name := strings.TrimPrefix(strings.ToLower(c.Name), "/")
				if strings.HasPrefix(name, "pth-") || strings.HasPrefix(name, "pth_") {
					pthTotal++
					if c.State == "running" {
						pthRunning++
					}
				}
			}
			if pthTotal > 0 {
				running, total = pthRunning, pthTotal
			} else {
				total = len(list)
				for _, c := range list {
					if c.State == "running" {
						running++
					}
				}
			}
		}
	}
	if !dockerOK {
		running, total = probeLocalServices(ctx)
	}

	grafanaURL := s.cfg.GrafanaPublicURL
	if s.cfg.AppEnv == "production" && strings.Contains(grafanaURL, "localhost") {
		grafanaURL = ""
	}

	return Snapshot{
		CPUPercent:        round1(cpu),
		RAMPercent:        round1(ramPct),
		RAMUsedGB:         round2(ramUsedGB),
		RAMTotalGB:        round2(ramTotalGB),
		DiskPercent:       round1(disk),
		UptimeHours:       round1(uptimeHours),
		RunningContainers: running,
		TotalContainers:   total,
		GrafanaURL:        grafanaURL,
		CollectedAt:       time.Now().UTC().Format(time.RFC3339),
	}
}

func (s *Service) sampleNativeCPU() float64 {
	tot, idle, ok := readCPUTicks()
	if !ok {
		s.mu.RLock()
		pct := s.lastCPUPct
		s.mu.RUnlock()
		return pct
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	if tot > s.lastCPUTotal && s.lastCPUTotal > 0 {
		totalDelta := float64(tot - s.lastCPUTotal)
		idleDelta := float64(0)
		if idle >= s.lastCPUIdle {
			idleDelta = float64(idle - s.lastCPUIdle)
		}
		pct := (1.0 - (idleDelta / totalDelta)) * 100.0
		if pct < 0 {
			pct = 0
		} else if pct > 100 {
			pct = 100
		}
		s.lastCPUPct = pct
	}
	s.lastCPUTotal = tot
	s.lastCPUIdle = idle
	return s.lastCPUPct
}

func probeLocalServices(ctx context.Context) (running, total int) {
	addrs := []string{
		"127.0.0.1:5432", // PostgreSQL
		"127.0.0.1:6379", // Redis
		"127.0.0.1:9000", // MinIO/Silo
		"127.0.0.1:8081", // Go backend
		"127.0.0.1:3000", // Next.js frontend
	}
	total = len(addrs)
	dialer := net.Dialer{Timeout: 250 * time.Millisecond}
	for _, addr := range addrs {
		conn, err := dialer.DialContext(ctx, "tcp", addr)
		if err == nil {
			_ = conn.Close()
			running++
		}
	}
	return running, total
}

// StartCollector samples metrics into an in-memory 24h ring buffer for environments without Prometheus.
func (s *Service) StartCollector(ctx context.Context) {
	select {
	case <-ctx.Done():
		return
	case <-time.After(2 * time.Second):
	}

	s.recordSample(ctx)

	ticker := time.NewTicker(15 * time.Second)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			s.recordSample(ctx)
		}
	}
}

func (s *Service) recordSample(ctx context.Context) {
	snap := s.CollectSnapshot(ctx)
	s.appendHistoryPoint(HistoryPoint{
		Timestamp: time.Now().UTC().Unix(),
		CPU:       snap.CPUPercent,
		RAM:       snap.RAMPercent,
		Disk:      snap.DiskPercent,
	})
}

func (s *Service) appendHistoryPoint(pt HistoryPoint) {
	const maxPoints = 5760 // 24h @ 15s intervals
	s.mu.Lock()
	defer s.mu.Unlock()
	s.history = append(s.history, pt)
	if len(s.history) > maxPoints {
		s.history = append([]HistoryPoint(nil), s.history[len(s.history)-maxPoints:]...)
	}
}

func (s *Service) historySince(startUnix int64) []HistoryPoint {
	s.mu.RLock()
	defer s.mu.RUnlock()

	filtered := make([]HistoryPoint, 0, len(s.history))
	for _, pt := range s.history {
		if pt.Timestamp >= startUnix {
			filtered = append(filtered, pt)
		}
	}
	const maxChartPoints = 120
	if len(filtered) <= maxChartPoints {
		return filtered
	}
	step := len(filtered) / maxChartPoints
	if step < 1 {
		step = 1
	}
	sampled := make([]HistoryPoint, 0, maxChartPoints+1)
	for i := 0; i < len(filtered); i += step {
		sampled = append(sampled, filtered[i])
	}
	return sampled
}

// HandleOverview returns live host and container metrics.
func (s *Service) HandleOverview(w http.ResponseWriter, r *http.Request) {
	snap := s.CollectSnapshot(r.Context())
	httpx.WriteJSON(w, http.StatusOK, map[string]any{
		"overview":            snap,
		"telegram_configured": s.cfg.TelegramBotToken != "" && s.cfg.TelegramAdminChatID != "",
	})
}

// HandleHistory returns time-series CPU, RAM, and Disk usage from Prometheus query_range.
func (s *Service) HandleHistory(w http.ResponseWriter, r *http.Request) {
	rangeParam := r.URL.Query().Get("range")
	window := 15 * time.Minute
	stepSeconds := 15
	switch rangeParam {
	case "1h":
		window = 1 * time.Hour
		stepSeconds = 30
	case "6h":
		window = 6 * time.Hour
		stepSeconds = 120
	case "24h":
		window = 24 * time.Hour
		stepSeconds = 300
	default:
		rangeParam = "15m"
	}

	end := time.Now().UTC()
	start := end.Add(-window)

	cpuSeries := s.queryRange(r.Context(), `100 - (avg(rate(node_cpu_seconds_total{mode="idle"}[2m])) * 100)`, start, end, stepSeconds)
	ramSeries := s.queryRange(r.Context(), `(1 - (node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes)) * 100`, start, end, stepSeconds)
	diskSeries := s.queryRange(r.Context(), `(1 - (node_filesystem_avail_bytes{mountpoint="/"} / node_filesystem_size_bytes{mountpoint="/"})) * 100`, start, end, stepSeconds)

	tsSet := make(map[int64]struct{})
	for ts := range cpuSeries {
		tsSet[ts] = struct{}{}
	}
	for ts := range ramSeries {
		tsSet[ts] = struct{}{}
	}
	for ts := range diskSeries {
		tsSet[ts] = struct{}{}
	}

	timestamps := make([]int64, 0, len(tsSet))
	for ts := range tsSet {
		timestamps = append(timestamps, ts)
	}
	sort.Slice(timestamps, func(i, j int) bool { return timestamps[i] < timestamps[j] })

	points := make([]HistoryPoint, 0, len(timestamps))
	for _, ts := range timestamps {
		points = append(points, HistoryPoint{
			Timestamp: ts,
			CPU:       cpuSeries[ts],
			RAM:       ramSeries[ts],
			Disk:      diskSeries[ts],
		})
	}

	if len(points) == 0 {
		points = s.historySince(start.Unix())
	}

	httpx.WriteJSON(w, http.StatusOK, map[string]any{
		"range":  rangeParam,
		"points": points,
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
