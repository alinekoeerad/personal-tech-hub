package users

import (
	"encoding/json"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/alinekoeerad/personal-tech-hub/backend/internal/audit"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/auth"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/crypto"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/httpx"
)

// UserSummary represents a user record displayed in the Admin Users Console.
type UserSummary struct {
	ID             string    `json:"id"`
	Email          string    `json:"email"`
	Role           string    `json:"role"`
	TOTPEnabled    bool      `json:"totp_enabled"`
	IsActive       bool      `json:"is_active"`
	ActiveSessions int       `json:"active_sessions"`
	CreatedAt      time.Time `json:"created_at"`
}

// Handler serves admin-only user provisioning endpoints.
type Handler struct {
	pool   *pgxpool.Pool
	logger *slog.Logger
}

// NewHandler constructs a users Handler.
func NewHandler(pool *pgxpool.Pool, logger *slog.Logger) *Handler {
	return &Handler{pool: pool, logger: logger}
}

// HandleList returns all users along with their active session counts.
func (h *Handler) HandleList(w http.ResponseWriter, r *http.Request) {
	rows, err := h.pool.Query(r.Context(), `
		SELECT u.id::text, u.email, u.role, u.totp_enabled, u.is_active,
		       COALESCE(COUNT(s.id) FILTER (WHERE s.is_revoked = FALSE AND s.expires_at > NOW()), 0)::int AS active_sessions,
		       u.created_at
		FROM users u
		LEFT JOIN user_sessions s ON s.user_id = u.id
		GROUP BY u.id
		ORDER BY u.created_at DESC
	`)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to list users")
		return
	}
	defer rows.Close()

	list := make([]UserSummary, 0)
	for rows.Next() {
		var u UserSummary
		if err := rows.Scan(&u.ID, &u.Email, &u.Role, &u.TOTPEnabled, &u.IsActive, &u.ActiveSessions, &u.CreatedAt); err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, "failed to read user row")
			return
		}
		list = append(list, u)
	}

	httpx.WriteJSON(w, http.StatusOK, map[string]any{"users": list})
}

type createUserRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

// HandleCreate provisions a new standard user account (no public sign-up).
func (h *Handler) HandleCreate(w http.ResponseWriter, r *http.Request) {
	actor, _ := auth.CurrentUser(r.Context())

	var req createUserRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	email := strings.ToLower(strings.TrimSpace(req.Email))
	if email == "" || !strings.Contains(email, "@") {
		httpx.WriteError(w, http.StatusBadRequest, "valid email is required")
		return
	}

	hash, err := crypto.HashPassword(req.Password)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	var created UserSummary
	err = h.pool.QueryRow(r.Context(), `
		INSERT INTO users (email, password_hash, role, totp_enabled, is_active)
		VALUES ($1, $2, 'user', FALSE, TRUE)
		RETURNING id::text, email, role, totp_enabled, is_active, 0, created_at
	`, email, hash).Scan(&created.ID, &created.Email, &created.Role, &created.TOTPEnabled, &created.IsActive, &created.ActiveSessions, &created.CreatedAt)
	if err != nil {
		if strings.Contains(err.Error(), "duplicate key") {
			httpx.WriteError(w, http.StatusConflict, "user with this email already exists")
			return
		}
		httpx.WriteError(w, http.StatusInternalServerError, "failed to create user")
		return
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "USER_CREATED",
		TargetType:  "user",
		TargetID:    created.ID,
		IPAddress:   httpx.ClientIP(r),
		Metadata:    map[string]any{"email": created.Email},
	})

	httpx.WriteJSON(w, http.StatusCreated, map[string]any{"user": created})
}

type updateUserRequest struct {
	IsActive *bool   `json:"is_active"`
	Password *string `json:"password"`
}

// HandleUpdate modifies a user's active status or resets their password.
func (h *Handler) HandleUpdate(w http.ResponseWriter, r *http.Request) {
	actor, _ := auth.CurrentUser(r.Context())
	targetID := r.PathValue("id")
	if targetID == "" {
		httpx.WriteError(w, http.StatusBadRequest, "user id is required")
		return
	}

	var req updateUserRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	if req.IsActive != nil {
		if targetID == actor.ID && !*req.IsActive {
			httpx.WriteError(w, http.StatusBadRequest, "cannot disable your own admin account")
			return
		}
		if _, err := h.pool.Exec(r.Context(), `
			UPDATE users SET is_active = $1, updated_at = NOW() WHERE id = $2
		`, *req.IsActive, targetID); err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, "failed to update user status")
			return
		}
		if !*req.IsActive {
			_, _ = h.pool.Exec(r.Context(), `UPDATE user_sessions SET is_revoked = TRUE WHERE user_id = $1`, targetID)
		}
	}

	if req.Password != nil && *req.Password != "" {
		hash, err := crypto.HashPassword(*req.Password)
		if err != nil {
			httpx.WriteError(w, http.StatusBadRequest, err.Error())
			return
		}
		if _, err := h.pool.Exec(r.Context(), `
			UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2
		`, hash, targetID); err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, "failed to reset password")
			return
		}
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "USER_UPDATED",
		TargetType:  "user",
		TargetID:    targetID,
		IPAddress:   httpx.ClientIP(r),
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "updated"})
}

// HandleRevokeSessions revokes all active sessions for a specific user.
func (h *Handler) HandleRevokeSessions(w http.ResponseWriter, r *http.Request) {
	actor, _ := auth.CurrentUser(r.Context())
	targetID := r.PathValue("id")
	if targetID == "" {
		httpx.WriteError(w, http.StatusBadRequest, "user id is required")
		return
	}

	if _, err := h.pool.Exec(r.Context(), `
		UPDATE user_sessions SET is_revoked = TRUE WHERE user_id = $1 AND is_revoked = FALSE
	`, targetID); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to revoke user sessions")
		return
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "ADMIN_REVOKED_USER_SESSIONS",
		TargetType:  "user",
		TargetID:    targetID,
		IPAddress:   httpx.ClientIP(r),
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "sessions_revoked"})
}
