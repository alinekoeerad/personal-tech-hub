package audit

import (
	"context"
	"encoding/json"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/alinekoeerad/personal-tech-hub/backend/internal/httpx"
)

// Entry describes an immutable audit log event.
type Entry struct {
	ActorUserID *string
	ActorType   string
	Action      string
	TargetType  string
	TargetID    string
	IPAddress   string
	Metadata    map[string]any
}

// LogRow represents an audit log record returned by the Admin Audit Console.
type LogRow struct {
	ID          int64          `json:"id"`
	ActorEmail  string         `json:"actor_email"`
	ActorType   string         `json:"actor_type"`
	Action      string         `json:"action"`
	TargetType  string         `json:"target_type"`
	TargetID    string         `json:"target_id"`
	IPAddress   string         `json:"ip_address"`
	Metadata    map[string]any `json:"metadata"`
	CreatedAt   time.Time      `json:"created_at"`
}

// Record persists an audit log entry safely without crashing requests on log error.
func Record(ctx context.Context, pool *pgxpool.Pool, logger *slog.Logger, e Entry) {
	if pool == nil {
		return
	}

	metaBytes := []byte("{}")
	if len(e.Metadata) > 0 {
		if b, err := json.Marshal(e.Metadata); err == nil {
			metaBytes = b
		}
	}

	_, err := pool.Exec(ctx, `
		INSERT INTO audit_logs (actor_user_id, actor_type, action, target_type, target_id, ip_address, metadata)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
	`, e.ActorUserID, e.ActorType, e.Action, e.TargetType, e.TargetID, e.IPAddress, metaBytes)
	if err != nil && logger != nil {
		logger.Error("audit_log_insert_failed", "action", e.Action, "error", err)
	}
}

// HandleAdminList returns recent audit log entries with optional action filtering.
func HandleAdminList(pool *pgxpool.Pool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
		if limit <= 0 || limit > 250 {
			limit = 100
		}
		actionFilter := strings.TrimSpace(r.URL.Query().Get("action"))

		rows, err := pool.Query(r.Context(), `
			SELECT a.id, COALESCE(u.email, ''), a.actor_type, a.action,
			       a.target_type, a.target_id, a.ip_address, a.metadata, a.created_at
			FROM audit_logs a
			LEFT JOIN users u ON u.id = a.actor_user_id
			WHERE ($1 = '' OR a.action ILIKE '%' || $1 || '%')
			ORDER BY a.created_at DESC
			LIMIT $2
		`, actionFilter, limit)
		if err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, "failed to load audit logs")
			return
		}
		defer rows.Close()

		logs := make([]LogRow, 0)
		for rows.Next() {
			var row LogRow
			var metaRaw []byte
			if err := rows.Scan(
				&row.ID, &row.ActorEmail, &row.ActorType, &row.Action,
				&row.TargetType, &row.TargetID, &row.IPAddress, &metaRaw, &row.CreatedAt,
			); err != nil {
				httpx.WriteError(w, http.StatusInternalServerError, "failed to read audit log")
				return
			}
			_ = json.Unmarshal(metaRaw, &row.Metadata)
			logs = append(logs, row)
		}

		httpx.WriteJSON(w, http.StatusOK, map[string]any{"logs": logs})
	}
}

// StartRetentionWorker periodically prunes audit_logs older than audit_retention_days.
func StartRetentionWorker(ctx context.Context, pool *pgxpool.Pool, logger *slog.Logger) {
	ticker := time.NewTicker(24 * time.Hour)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			days := 180
			var raw []byte
			if err := pool.QueryRow(ctx, `SELECT value_json FROM system_settings WHERE key = 'audit_retention_days'`).Scan(&raw); err == nil {
				var parsed int
				if json.Unmarshal(raw, &parsed) == nil && parsed >= 30 {
					days = parsed
				}
			}
			tag, err := pool.Exec(ctx, `
				DELETE FROM audit_logs WHERE created_at < NOW() - ($1 || ' days')::interval
			`, strconv.Itoa(days))
			if err != nil && logger != nil {
				logger.Error("audit_retention_failed", "error", err)
			} else if logger != nil && tag.RowsAffected() > 0 {
				logger.Info("audit_retention_pruned", "deleted", tag.RowsAffected(), "retention_days", days)
			}
		}
	}
}
