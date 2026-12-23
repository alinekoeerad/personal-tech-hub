package telegram

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"html"
	"io"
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

const statusMessageSettingKey = "telegram_status_message_id"

var errMessageNotFound = errors.New("telegram message not found")

// StatusMessageStore persists the pinned live status message ID across restarts.
type StatusMessageStore interface {
	GetStatusMessageID(ctx context.Context) int64
	SaveStatusMessageID(ctx context.Context, messageID int64) error
}

type pgStatusStore struct {
	pool *pgxpool.Pool
}

func (s *pgStatusStore) GetStatusMessageID(ctx context.Context) int64 {
	if s.pool == nil {
		return 0
	}
	var raw []byte
	if err := s.pool.QueryRow(ctx, `SELECT value_json FROM system_settings WHERE key = $1`, statusMessageSettingKey).Scan(&raw); err != nil {
		return 0
	}
	var id int64
	if err := json.Unmarshal(raw, &id); err != nil {
		return 0
	}
	return id
}

func (s *pgStatusStore) SaveStatusMessageID(ctx context.Context, messageID int64) error {
	if s.pool == nil {
		return nil
	}
	raw, _ := json.Marshal(messageID)
	_, err := s.pool.Exec(ctx, `
		INSERT INTO system_settings (key, value_json, category, updated_at)
		VALUES ($1, $2, 'telegram', NOW())
		ON CONFLICT (key)
		DO UPDATE SET value_json = EXCLUDED.value_json, updated_at = NOW()
	`, statusMessageSettingKey, raw)
	return err
}

// Bot sends scheduled live status updates (single pinned/edited message) and instant critical alerts via Telegram.
type Bot struct {
	pool        *pgxpool.Pool
	mon         *monitoring.Service
	cfg         config.Config
	logger      *slog.Logger
	httpClient  *http.Client
	apiBaseURL  string
	statusStore StatusMessageStore
}

// NewBot constructs a Telegram Bot worker.
func NewBot(pool *pgxpool.Pool, mon *monitoring.Service, cfg config.Config, logger *slog.Logger) *Bot {
	return &Bot{
		pool:        pool,
		mon:         mon,
		cfg:         cfg,
		logger:      logger,
		httpClient:  &http.Client{Timeout: 10 * time.Second},
		apiBaseURL:  "https://api.telegram.org",
		statusStore: &pgStatusStore{pool: pool},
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
		"%s <b>Personal Tech Hub — Live Status</b>\n"+
			"━━━━━━━━━━━━━━━━━━━━\n"+
			"🧠 <b>CPU:</b>   <code>%5.1f%%</code>  <code>%s</code>\n"+
			"🧱 <b>RAM:</b>   <code>%5.1f%%</code>  <code>%s</code>\n"+
			"        └ <code>%.2f / %.2f GB</code>\n"+
			"💾 <b>Disk:</b>  <code>%5.1f%%</code>  <code>%s</code>\n"+
			"🐳 <b>Containers:</b> <code>%d / %d running</code>\n"+
			"⏱ <b>Uptime:</b>     <code>%.1f h</code>\n"+
			"━━━━━━━━━━━━━━━━━━━━\n"+
			"🕒 <i>Updated %s UTC</i>",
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
			"📈 <b>Current:</b> <code>%.1f</code> (Threshold: <code>%.1f</code>)\n"+
			"🕒 <i>%s UTC</i>",
		strings.ToUpper(metric),
		current,
		threshold,
		time.Now().UTC().Format("2006-01-02 15:04:05"),
	)
}

// FormatCriticalAlert formats an instant critical operational alert (backup failure, service down, etc.).
func FormatCriticalAlert(title, detail string) string {
	return fmt.Sprintf(
		"🚨 <b>%s — Personal Tech Hub</b>\n"+
			"━━━━━━━━━━━━━━━━━━━━\n"+
			"⚠️ %s\n"+
			"🕒 <i>%s UTC</i>",
		title,
		detail,
		time.Now().UTC().Format("2006-01-02 15:04:05"),
	)
}

type tgAPIResponse struct {
	OK          bool   `json:"ok"`
	Description string `json:"description"`
	Result      struct {
		MessageID int64 `json:"message_id"`
	} `json:"result"`
}

func (b *Bot) postTelegram(ctx context.Context, method string, payload map[string]any) (tgAPIResponse, int, error) {
	endpoint := fmt.Sprintf("%s/bot%s/%s", strings.TrimRight(b.apiBaseURL, "/"), b.cfg.TelegramBotToken, method)
	body, _ := json.Marshal(payload)

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(body))
	if err != nil {
		return tgAPIResponse{}, 0, err
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := b.httpClient.Do(req)
	if err != nil {
		return tgAPIResponse{}, 0, err
	}
	defer func() { _ = resp.Body.Close() }()

	raw, _ := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	var parsed tgAPIResponse
	_ = json.Unmarshal(raw, &parsed)

	if resp.StatusCode >= 400 || (!parsed.OK && len(raw) > 0 && parsed.Description != "") {
		return parsed, resp.StatusCode, fmt.Errorf("telegram API returned status %d: %s", resp.StatusCode, parsed.Description)
	}
	return parsed, resp.StatusCode, nil
}

// SendMessage posts an HTML-formatted push notification to the configured admin Telegram chat.
func (b *Bot) SendMessage(ctx context.Context, text string) error {
	_, err := b.SendMessageWithID(ctx, text)
	return err
}

// SendMessageWithID posts an HTML message and returns its Telegram message_id.
func (b *Bot) SendMessageWithID(ctx context.Context, text string) (int64, error) {
	if b.cfg.TelegramBotToken == "" || b.cfg.TelegramAdminChatID == "" {
		return 0, nil
	}
	res, _, err := b.postTelegram(ctx, "sendMessage", map[string]any{
		"chat_id":                  b.cfg.TelegramAdminChatID,
		"text":                     text,
		"parse_mode":               "HTML",
		"disable_web_page_preview": true,
	})
	if err != nil {
		return 0, err
	}
	return res.Result.MessageID, nil
}

// EditMessageText updates an existing Telegram message in place.
func (b *Bot) EditMessageText(ctx context.Context, messageID int64, text string) error {
	if b.cfg.TelegramBotToken == "" || b.cfg.TelegramAdminChatID == "" || messageID <= 0 {
		return nil
	}
	res, status, err := b.postTelegram(ctx, "editMessageText", map[string]any{
		"chat_id":                  b.cfg.TelegramAdminChatID,
		"message_id":               messageID,
		"text":                     text,
		"parse_mode":               "HTML",
		"disable_web_page_preview": true,
	})
	if err != nil {
		desc := strings.ToLower(res.Description)
		if strings.Contains(desc, "message is not modified") {
			return nil
		}
		if status == 400 && (strings.Contains(desc, "message to edit not found") ||
			strings.Contains(desc, "message_id_invalid") ||
			strings.Contains(desc, "message can't be edited")) {
			return errMessageNotFound
		}
		return err
	}
	return nil
}

// PinMessage pins the live status message silently in the admin chat.
func (b *Bot) PinMessage(ctx context.Context, messageID int64) error {
	if b.cfg.TelegramBotToken == "" || b.cfg.TelegramAdminChatID == "" || messageID <= 0 {
		return nil
	}
	_, _, err := b.postTelegram(ctx, "pinChatMessage", map[string]any{
		"chat_id":              b.cfg.TelegramAdminChatID,
		"message_id":           messageID,
		"disable_notification": true,
	})
	return err
}

// UpsertLiveStatusMessage maintains a single pinned live status message and edits it in place.
func (b *Bot) UpsertLiveStatusMessage(ctx context.Context, snap monitoring.Snapshot) error {
	if b.cfg.TelegramBotToken == "" || b.cfg.TelegramAdminChatID == "" {
		return nil
	}

	text := FormatHealthReport(snap)
	if b.statusStore != nil {
		if msgID := b.statusStore.GetStatusMessageID(ctx); msgID > 0 {
			err := b.EditMessageText(ctx, msgID, text)
			if err == nil {
				return nil
			}
			if !errors.Is(err, errMessageNotFound) {
				return err
			}
		}
	}

	newID, err := b.SendMessageWithID(ctx, text)
	if err != nil {
		return err
	}
	if newID > 0 {
		if pinErr := b.PinMessage(ctx, newID); pinErr != nil && b.logger != nil {
			b.logger.Warn("telegram_pin_failed", "error", pinErr)
		}
		if b.statusStore != nil {
			_ = b.statusStore.SaveStatusMessageID(ctx, newID)
		}
	}
	return nil
}

// FormatAccessRequest formats a standalone HTML notification for a new demo access request.
func FormatAccessRequest(projectName, requesterName, contact, message string) string {
	var msgBlock string
	if strings.TrimSpace(message) != "" {
		msgBlock = fmt.Sprintf("\n💬 <b>Message:</b>\n%s", html.EscapeString(strings.TrimSpace(message)))
	}
	return fmt.Sprintf(
		"🔑 <b>New Demo Access Request</b>\n"+
			"━━━━━━━━━━━━━━━━━━━━\n"+
			"📦 <b>Project:</b> %s\n"+
			"👤 <b>Name:</b> %s\n"+
			"📬 <b>Contact:</b> <code>%s</code>%s\n"+
			"🕒 <i>%s UTC</i>",
		html.EscapeString(projectName),
		html.EscapeString(requesterName),
		html.EscapeString(contact),
		msgBlock,
		time.Now().UTC().Format("2006-01-02 15:04:05"),
	)
}

// SendAccessRequest sends a dedicated notification for a new demo access request,
// routing to TELEGRAM_REQUESTS_CHAT_ID (and optional message_thread_id) if configured,
// or falling back to TELEGRAM_ADMIN_CHAT_ID.
func (b *Bot) SendAccessRequest(ctx context.Context, projectName, requesterName, contact, message string) error {
	if b.cfg.TelegramBotToken == "" {
		return nil
	}
	chatID := strings.TrimSpace(b.cfg.TelegramRequestsChatID)
	if chatID == "" {
		chatID = strings.TrimSpace(b.cfg.TelegramAdminChatID)
	}
	if chatID == "" {
		return nil
	}

	payload := map[string]any{
		"chat_id":                  chatID,
		"text":                     FormatAccessRequest(projectName, requesterName, contact, message),
		"parse_mode":               "HTML",
		"disable_web_page_preview": true,
	}
	if b.cfg.TelegramRequestsThreadID > 0 {
		payload["message_thread_id"] = b.cfg.TelegramRequestsThreadID
	}

	_, _, err := b.postTelegram(ctx, "sendMessage", payload)
	if err != nil && b.logger != nil {
		b.logger.Error("telegram_access_request_failed", "error", err)
	}
	return err
}

// SendCriticalAlert sends an immediate push notification for critical operational events.
func (b *Bot) SendCriticalAlert(ctx context.Context, title, detail string) {
	if b.cfg.TelegramBotToken == "" || b.cfg.TelegramAdminChatID == "" {
		return
	}
	if err := b.SendMessage(ctx, FormatCriticalAlert(title, detail)); err != nil && b.logger != nil {
		b.logger.Error("telegram_critical_alert_failed", "error", err)
	}
}

// StartScheduler runs the 30-minute live status edit and 1-minute critical threshold alert evaluator.
func (b *Bot) StartScheduler(ctx context.Context) {
	lastReport := time.Now().UTC()

	// Send an initial live status report shortly after boot so admins don't wait 30 minutes.
	if b.cfg.TelegramBotToken != "" && b.cfg.TelegramAdminChatID != "" {
		select {
		case <-ctx.Done():
			return
		case <-time.After(15 * time.Second):
			snap := b.mon.CollectSnapshot(ctx)
			if err := b.UpsertLiveStatusMessage(ctx, snap); err != nil && b.logger != nil {
				b.logger.Error("telegram_initial_status_failed", "error", err)
			}
			lastReport = time.Now().UTC()
		}
	}

	ticker := time.NewTicker(1 * time.Minute)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			snap := b.mon.CollectSnapshot(ctx)
			b.evaluateAlerts(ctx, snap)

			intervalMinutes := b.getReportIntervalMinutes(ctx)
			if intervalMinutes > 0 && time.Since(lastReport) >= time.Duration(intervalMinutes)*time.Minute {
				if err := b.UpsertLiveStatusMessage(ctx, snap); err != nil && b.logger != nil {
					b.logger.Error("telegram_status_update_failed", "error", err)
				} else if b.cfg.TelegramBotToken != "" && b.cfg.TelegramAdminChatID != "" {
					audit.Record(ctx, b.pool, b.logger, audit.Entry{
						ActorType: "system",
						Action:    "TELEGRAM_LIVE_STATUS_UPDATED",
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
		case "service_down":
			if snap.TotalContainers > 0 && snap.RunningContainers < snap.TotalContainers {
				current = float64(snap.TotalContainers - snap.RunningContainers)
			}
		case "failed_login":
			var failedCount int
			_ = b.pool.QueryRow(ctx, `
				SELECT COUNT(*) FROM audit_logs
				WHERE action = 'LOGIN_FAILED' AND created_at > NOW() - INTERVAL '15 minutes'
			`).Scan(&failedCount)
			current = float64(failedCount)
		default:
			continue
		}

		exceeded := current > threshold
		if metric == "service_down" || metric == "failed_login" {
			exceeded = current >= threshold
		}
		if !exceeded {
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

// HandleTestReport updates the live status message (or sends + pins it) on Admin request.
func (b *Bot) HandleTestReport(w http.ResponseWriter, r *http.Request) {
	actor, _ := auth.CurrentUser(r.Context())
	if b.cfg.TelegramBotToken == "" || b.cfg.TelegramAdminChatID == "" {
		httpx.WriteError(w, http.StatusBadRequest, "TELEGRAM_BOT_TOKEN and TELEGRAM_ADMIN_CHAT_ID are not configured in .env")
		return
	}

	snap := b.mon.CollectSnapshot(r.Context())
	if err := b.UpsertLiveStatusMessage(r.Context(), snap); err != nil {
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
