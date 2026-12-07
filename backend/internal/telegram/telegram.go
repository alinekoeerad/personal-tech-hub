package telegram

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/alinekoeerad/personal-tech-hub/backend/internal/audit"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/auth"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/config"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/httpx"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/monitoring"
)

// Bot sends scheduled 30-minute health reports and instant threshold alerts via Telegram.
type Bot struct {
	pool       *pgxpool.Pool
	mon        *monitoring.Service
	cfg        config.Config
	logger     *slog.Logger
	httpClient *http.Client
}

// NewBot constructs a Telegram Bot worker.
func NewBot(pool *pgxpool.Pool, mon *monitoring.Service, cfg config.Config, logger *slog.Logger) *Bot {
	return &Bot{
		pool:       pool,
		mon:        mon,
		cfg:        cfg,
		logger:     logger,
		httpClient: &http.Client{Timeout: 10 * time.Second},
	}
}

func progressBar(pct float64) string {
	if pct < 0 {
		pct = 0
	}
	if pct > 100 {
		pct = 100
	}
	filled := int(pct/10 + 0.5)
	if filled > 10 {
		filled = 10
	}
	return strings.Repeat("▓", filled) + strings.Repeat("░", 10-filled)
}

func overallStatusEmoji(snap monitoring.Snapshot) string {
	if snap.CPUPercent >= 90 || snap.RAMPercent >= 90 || snap.DiskPercent >= 92 {
		return "🔴"
	}
	if snap.CPUPercent >= 75 || snap.RAMPercent >= 80 || snap.DiskPercent >= 85 {
		return "🟡"
	}
	return "🟢"
}

// FormatHealthReport formats a clean, emoji-rich HTML server health summary for Telegram.
func FormatHealthReport(snap monitoring.Snapshot) string {
	status := overallStatusEmoji(snap)
	ts := strings.TrimSuffix(strings.ReplaceAll(snap.CollectedAt, "T", " "), "Z")
	return fmt.Sprintf(
		"%s <b>Personal Tech Hub — Health Report</b>\n"+
			"━━━━━━━━━━━━━━━━━━━━\n"+
			"🧠 <b>CPU:</b>   <code>%5.1f%%</code>  <code>%s</code>\n"+
			"🧱 <b>RAM:</b>   <code>%5.1f%%</code>  <code>%s</code>\n"+
			"        └ <code>%.2f / %.2f GB</code>\n"+
			"💾 <b>Disk:</b>  <code>%5.1f%%</code>  <code>%s</code>\n"+
			"🐳 <b>Containers:</b> <code>%d / %d running</code>\n"+
			"⏱ <b>Uptime:</b>     <code>%.1f h</code>\n"+
			"━━━━━━━━━━━━━━━━━━━━\n"+
			"🕒 <i>%s UTC</i>",
		status,
		snap.CPUPercent, progressBar(snap.CPUPercent),
		snap.RAMPercent, progressBar(snap.RAMPercent),
		snap.RAMUsedGB, snap.RAMTotalGB,
		snap.DiskPercent, progressBar(snap.DiskPercent),
		snap.RunningContainers, snap.TotalContainers,
		snap.UptimeHours,
		ts,
	)
}

// FormatAlert formats an instant threshold breach alert for Telegram.
func FormatAlert(metric string, current, threshold float64) string {
	return fmt.Sprintf(
		"🚨 <b>ALERT — Personal Tech Hub</b>\n"+
			"━━━━━━━━━━━━━━━━━━━━\n"+
			"⚠️ <b>Metric:</b> <code>%s</code>\n"+
			"📈 <b>Current:</b> <code>%.1f%%</code> (Threshold: <code>%.1f%%</code>)\n"+
			"🕒 <i>%s UTC</i>",
		strings.ToUpper(metric),
		current,
		threshold,
		time.Now().UTC().Format("2006-01-02 15:04:05"),
	)
}

// SendMessage posts an HTML-formatted message to the configured admin Telegram chat.
func (b *Bot) SendMessage(ctx context.Context, text string) error {
	if b.cfg.TelegramBotToken == "" || b.cfg.TelegramAdminChatID == "" {
		return nil
	}

	endpoint := fmt.Sprintf("https://api.telegram.org/bot%s/sendMessage", b.cfg.TelegramBotToken)
	body, _ := json.Marshal(map[string]any{
		"chat_id":                  b.cfg.TelegramAdminChatID,
		"text":                     text,
		"parse_mode":               "HTML",
		"disable_web_page_preview": true,
	})

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := b.httpClient.Do(req)
	if err != nil {
		return err
	}
	defer func() { _ = resp.Body.Close() }()

	if resp.StatusCode >= 400 {
		return fmt.Errorf("telegram API returned status %d", resp.StatusCode)
	}
	return nil
}

// StartScheduler runs the 30-minute health report and 1-minute threshold alert evaluator.
func (b *Bot) StartScheduler(ctx context.Context) {
	ticker := time.NewTicker(1 * time.Minute)
	defer ticker.Stop()

	lastReport := time.Now().UTC()

	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			snap := b.mon.CollectSnapshot(ctx)
			b.evaluateAlerts(ctx, snap)

			intervalMinutes := b.getReportIntervalMinutes(ctx)
			if intervalMinutes > 0 && time.Since(lastReport) >= time.Duration(intervalMinutes)*time.Minute {
				msg := FormatHealthReport(snap)
				if err := b.SendMessage(ctx, msg); err != nil && b.logger != nil {
					b.logger.Error("telegram_report_failed", "error", err)
				} else if b.cfg.TelegramBotToken != "" && b.cfg.TelegramAdminChatID != "" {
					audit.Record(ctx, b.pool, b.logger, audit.Entry{
						ActorType: "system",
						Action:    "TELEGRAM_HEALTH_REPORT_SENT",
					})
				}
				lastReport = time.Now().UTC()
			}
		}
	}
}

func (b *Bot) getReportIntervalMinutes(ctx context.Context) int {
	var raw []byte
	err := b.pool.QueryRow(ctx, `SELECT value_json FROM system_settings WHERE key = 'telegram_report_interval_minutes'`).Scan(&raw)
	if err != nil {
		return 30
	}
	var val int
	if err := json.Unmarshal(raw, &val); err != nil || val < 0 {
		return 30
	}
	return val
}

func (b *Bot) evaluateAlerts(ctx context.Context, snap monitoring.Snapshot) {
	rows, err := b.pool.Query(ctx, `
		SELECT metric_name, threshold_value, is_enabled, cooldown_minutes, last_triggered_at
		FROM alert_rules
		WHERE is_enabled = TRUE
	`)
	if err != nil {
		return
	}
	defer rows.Close()

	for rows.Next() {
		var metric string
		var threshold float64
		var enabled bool
		var cooldown int
		var lastTriggered *time.Time
		if err := rows.Scan(&metric, &threshold, &enabled, &cooldown, &lastTriggered); err != nil {
			continue
		}

		var current float64
		switch metric {
		case "cpu":
			current = snap.CPUPercent
		case "ram":
			current = snap.RAMPercent
		case "disk":
			current = snap.DiskPercent
		default:
			continue
		}

		if current <= threshold {
			continue
		}
		if lastTriggered != nil && time.Since(*lastTriggered) < time.Duration(cooldown)*time.Minute {
			continue
		}

		alertMsg := FormatAlert(metric, current, threshold)
		_ = b.SendMessage(ctx, alertMsg)
		_, _ = b.pool.Exec(ctx, `UPDATE alert_rules SET last_triggered_at = NOW() WHERE metric_name = $1`, metric)
		audit.Record(ctx, b.pool, b.logger, audit.Entry{
			ActorType:  "system",
			Action:     "ALERT_TRIGGERED",
			TargetType: "metric",
			TargetID:   metric,
			Metadata:   map[string]any{"value": current, "threshold": threshold},
		})
	}
}

// HandleTestReport sends an immediate health report via Telegram on Admin request.
func (b *Bot) HandleTestReport(w http.ResponseWriter, r *http.Request) {
	actor, _ := auth.CurrentUser(r.Context())
	if b.cfg.TelegramBotToken == "" || b.cfg.TelegramAdminChatID == "" {
		httpx.WriteError(w, http.StatusBadRequest, "TELEGRAM_BOT_TOKEN and TELEGRAM_ADMIN_CHAT_ID are not configured in .env")
		return
	}

	snap := b.mon.CollectSnapshot(r.Context())
	if err := b.SendMessage(r.Context(), FormatHealthReport(snap)); err != nil {
		httpx.WriteError(w, http.StatusBadGateway, err.Error())
		return
	}

	audit.Record(r.Context(), b.pool, b.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "TELEGRAM_TEST_SENT",
		IPAddress:   httpx.ClientIP(r),
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "sent"})
}
