package settings

import (
	"encoding/json"
	"log/slog"
	"net/http"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/alinekoeerad/personal-tech-hub/backend/internal/audit"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/auth"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/httpx"
)

// SettingItem represents a dynamic key/value system setting.
type SettingItem struct {
	Key      string `json:"key"`
	Value    any    `json:"value"`
	Category string `json:"category"`
}

// Handler serves dynamic system settings endpoints.
type Handler struct {
	pool   *pgxpool.Pool
	logger *slog.Logger
}

// NewHandler constructs a settings Handler.
func NewHandler(pool *pgxpool.Pool, logger *slog.Logger) *Handler {
	return &Handler{pool: pool, logger: logger}
}

// HandleList returns all system settings.
func (h *Handler) HandleList(w http.ResponseWriter, r *http.Request) {
	rows, err := h.pool.Query(r.Context(), `
		SELECT key, value_json, category FROM system_settings ORDER BY key ASC
	`)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to load settings")
		return
	}
	defer rows.Close()

	list := make([]SettingItem, 0)
	for rows.Next() {
		var item SettingItem
		var raw []byte
		if err := rows.Scan(&item.Key, &raw, &item.Category); err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, "failed to read setting")
			return
		}
		_ = json.Unmarshal(raw, &item.Value)
		list = append(list, item)
	}

	httpx.WriteJSON(w, http.StatusOK, map[string]any{"settings": list})
}

type updateSettingRequest struct {
	Value    any    `json:"value"`
	Category string `json:"category"`
}

// HandleUpdate upserts a dynamic system setting.
func (h *Handler) HandleUpdate(w http.ResponseWriter, r *http.Request) {
	actor, _ := auth.CurrentUser(r.Context())
	key := r.PathValue("key")

	var req updateSettingRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	if req.Category == "" {
		req.Category = "general"
	}

	raw, err := json.Marshal(req.Value)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid value")
		return
	}

	if _, err := h.pool.Exec(r.Context(), `
		INSERT INTO system_settings (key, value_json, category, updated_at)
		VALUES ($1, $2, $3, NOW())
		ON CONFLICT (key)
		DO UPDATE SET value_json = EXCLUDED.value_json, updated_at = NOW()
	`, key, raw, req.Category); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to update setting")
		return
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "SETTING_UPDATED",
		TargetType:  "setting",
		TargetID:    key,
		IPAddress:   httpx.ClientIP(r),
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "updated"})
}
