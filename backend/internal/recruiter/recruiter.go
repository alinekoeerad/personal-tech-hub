package recruiter

import (
	"encoding/json"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/alinekoeerad/personal-tech-hub/backend/internal/audit"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/auth"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/config"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/crypto"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/httpx"
)

const recruiterCookieName = "pth_recruiter"

// PassRecord represents a Recruiter Pass summary for the Admin console.
type PassRecord struct {
	ID                string     `json:"id"`
	Label             string     `json:"label"`
	AllowedServiceIDs []string   `json:"allowed_service_ids"`
	MaxUses           int        `json:"max_uses"`
	UsedCount         int        `json:"used_count"`
	ExpiresAt         *time.Time `json:"expires_at,omitempty"`
	IsRevoked         bool       `json:"is_revoked"`
	CreatedAt         time.Time  `json:"created_at"`
}

// Handler manages Recruiter Passes and token exchange.
type Handler struct {
	pool   *pgxpool.Pool
	cfg    config.Config
	logger *slog.Logger
}

// NewHandler constructs a recruiter Handler.
func NewHandler(pool *pgxpool.Pool, cfg config.Config, logger *slog.Logger) *Handler {
	return &Handler{pool: pool, cfg: cfg, logger: logger}
}

// HandleAdminList returns all Recruiter Passes.
func (h *Handler) HandleAdminList(w http.ResponseWriter, r *http.Request) {
	rows, err := h.pool.Query(r.Context(), `
		SELECT id::text, label, allowed_service_ids, max_uses, used_count, expires_at, is_revoked, created_at
		FROM recruiter_passes
		ORDER BY created_at DESC
	`)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to list recruiter passes")
		return
	}
	defer rows.Close()

	list := make([]PassRecord, 0)
	for rows.Next() {
		var p PassRecord
		var svcRaw []byte
		if err := rows.Scan(&p.ID, &p.Label, &svcRaw, &p.MaxUses, &p.UsedCount, &p.ExpiresAt, &p.IsRevoked, &p.CreatedAt); err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, "failed to read recruiter pass")
			return
		}
		_ = json.Unmarshal(svcRaw, &p.AllowedServiceIDs)
		if p.AllowedServiceIDs == nil {
			p.AllowedServiceIDs = []string{}
		}
		list = append(list, p)
	}

	httpx.WriteJSON(w, http.StatusOK, map[string]any{"passes": list})
}

type createPassRequest struct {
	Label             string   `json:"label"`
	AllowedServiceIDs []string `json:"allowed_service_ids"`
	MaxUses           int      `json:"max_uses"`
	ValidDays         int      `json:"valid_days"`
}

// HandleAdminCreate generates a new Recruiter Pass and returns its one-time raw token.
func (h *Handler) HandleAdminCreate(w http.ResponseWriter, r *http.Request) {
	actor, _ := auth.CurrentUser(r.Context())

	var req createPassRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	label := strings.TrimSpace(req.Label)
	if label == "" {
		httpx.WriteError(w, http.StatusBadRequest, "label is required")
		return
	}
	if req.MaxUses <= 0 {
		req.MaxUses = 25
	}
	if req.ValidDays <= 0 {
		req.ValidDays = 14
	}

	rawToken, err := crypto.GenerateToken(24)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to generate pass token")
		return
	}
	tokenHash := crypto.HashToken(rawToken)
	expiresAt := time.Now().UTC().Add(time.Duration(req.ValidDays) * 24 * time.Hour)

	svcJSON, _ := json.Marshal(req.AllowedServiceIDs)
	if len(req.AllowedServiceIDs) == 0 {
		svcJSON = []byte("[]")
	}

	var id string
	err = h.pool.QueryRow(r.Context(), `
		INSERT INTO recruiter_passes (label, token_hash, allowed_service_ids, max_uses, expires_at)
		VALUES ($1, $2, $3, $4, $5)
		RETURNING id::text
	`, label, tokenHash, svcJSON, req.MaxUses, expiresAt).Scan(&id)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to create recruiter pass")
		return
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "RECRUITER_PASS_CREATED",
		TargetType:  "recruiter_pass",
		TargetID:    id,
		IPAddress:   httpx.ClientIP(r),
		Metadata:    map[string]any{"label": label},
	})

	httpx.WriteJSON(w, http.StatusCreated, map[string]any{
		"id":    id,
		"token": rawToken,
		"path":  "/pass/" + rawToken,
	})
}

// HandleAdminRevoke revokes an active Recruiter Pass.
func (h *Handler) HandleAdminRevoke(w http.ResponseWriter, r *http.Request) {
	actor, _ := auth.CurrentUser(r.Context())
	id := r.PathValue("id")

	if _, err := h.pool.Exec(r.Context(), `UPDATE recruiter_passes SET is_revoked = TRUE WHERE id = $1`, id); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to revoke pass")
		return
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "RECRUITER_PASS_REVOKED",
		TargetType:  "recruiter_pass",
		TargetID:    id,
		IPAddress:   httpx.ClientIP(r),
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "revoked"})
}

type exchangeRequest struct {
	Token string `json:"token"`
}

// HandleExchange validates a resume Recruiter Pass token without manual approval and issues a scoped cookie.
func (h *Handler) HandleExchange(w http.ResponseWriter, r *http.Request) {
	var req exchangeRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || strings.TrimSpace(req.Token) == "" {
		httpx.WriteError(w, http.StatusBadRequest, "pass token is required")
		return
	}

	tokenHash := crypto.HashToken(strings.TrimSpace(req.Token))
	var id, label string
	err := h.pool.QueryRow(r.Context(), `
		UPDATE recruiter_passes
		SET used_count = used_count + 1
		WHERE token_hash = $1
		  AND is_revoked = FALSE
		  AND (expires_at IS NULL OR expires_at > NOW())
		  AND used_count < max_uses
		RETURNING id::text, label
	`, tokenHash).Scan(&id, &label)
	if err != nil {
		httpx.WriteError(w, http.StatusUnauthorized, "recruiter pass is invalid, expired, or revoked")
		return
	}

	exp := time.Now().UTC().Add(12 * time.Hour)
	payload := id + "|" + label + "|" + exp.Format(time.RFC3339)
	enc, err := crypto.EncryptAESGCM(payload, h.cfg.SecretsEncryptionKey)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to issue recruiter session")
		return
	}

	http.SetCookie(w, &http.Cookie{
		Name:     recruiterCookieName,
		Value:    enc,
		Path:     "/",
		Expires:  exp,
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		Secure:   h.cfg.AppEnv == "production",
	})

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorType:  "recruiter",
		Action:     "RECRUITER_PASS_USED",
		TargetType: "recruiter_pass",
		TargetID:   id,
		IPAddress:  httpx.ClientIP(r),
		Metadata:   map[string]any{"label": label},
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]string{
		"status": "authenticated",
		"label":  label,
	})
}

// ReadRecruiterCookie extracts and validates an active Recruiter Pass cookie.
func ReadRecruiterCookie(r *http.Request, encryptionKey string) (string, string, bool) {
	c, err := r.Cookie(recruiterCookieName)
	if err != nil || c.Value == "" {
		return "", "", false
	}
	plain, err := crypto.DecryptAESGCM(c.Value, encryptionKey)
	if err != nil {
		return "", "", false
	}
	parts := strings.Split(plain, "|")
	if len(parts) != 3 {
		return "", "", false
	}
	exp, err := time.Parse(time.RFC3339, parts[2])
	if err != nil || time.Now().UTC().After(exp) {
		return "", "", false
	}
	return parts[0], parts[1], true
}
