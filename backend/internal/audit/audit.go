package audit

import (
	"context"
	"encoding/json"
	"log/slog"

	"github.com/jackc/pgx/v5/pgxpool"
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

// Record persists an audit log entry asynchronously/safely without crashing requests on log error.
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
