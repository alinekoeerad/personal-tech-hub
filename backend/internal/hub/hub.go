package hub

import (
	"context"
	"crypto/subtle"
	"encoding/json"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/alinekoeerad/personal-tech-hub/backend/internal/audit"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/auth"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/config"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/crypto"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/dockerops"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/httpx"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/quota"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/recruiter"
)

// Handler serves Traefik ForwardAuth, Hosted Apps Hub, AI Quotas, and Admin Level 3 Secrets/Redeploy.
type Handler struct {
	pool            *pgxpool.Pool
	docker          *dockerops.Client
	cfg             config.Config
	logger          *slog.Logger
	tokenStore      quota.TokenStore
	rpm             *quota.RPMTracker
	onQuotaExhaust  func(ctx context.Context, serviceID, userID string, totalTokens, limit int64)
}

// NewHandler constructs a hub Handler.
func NewHandler(pool *pgxpool.Pool, docker *dockerops.Client, cfg config.Config, logger *slog.Logger) *Handler {
	var store quota.TokenStore
	if cfg.RedisAddr != "" {
		store = quota.NewRedisStore(cfg.RedisAddr, cfg.RedisPassword)
	} else {
		store = quota.NewMemoryStore()
	}
	return &Handler{
		pool:       pool,
		docker:     docker,
		cfg:        cfg,
		logger:     logger,
		tokenStore: store,
		rpm:        quota.NewRPMTracker(),
	}
}

// HandleForwardAuth implements Traefik ForwardAuth (/internal/auth/verify) enforcing ACL, Maintenance Mode, and AI Quotas.
func (h *Handler) HandleForwardAuth(w http.ResponseWriter, r *http.Request) {
	if h.pool == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "database unavailable")
		return
	}

	host := strings.Split(r.Header.Get("X-Forwarded-Host"), ":")[0]
	if host == "" {
		host = strings.Split(r.Host, ":")[0]
	}
	uri := r.Header.Get("X-Forwarded-Uri")
	pathPrefix := ""
	if strings.HasPrefix(uri, "/apps/") {
		parts := strings.SplitN(strings.TrimPrefix(uri, "/"), "/", 3)
		if len(parts) >= 2 {
			pathPrefix = "/apps/" + parts[1]
		}
	}

	var serviceID, accessMode string
	var maintenance bool
	err := h.pool.QueryRow(r.Context(), `
		SELECT id::text, access_mode, maintenance_mode
		FROM projects_services
		WHERE ($2 <> '' AND (public_host_or_path = $2 OR public_host_or_path ILIKE '%' || $2 || '%'))
		   OR ($1 <> '' AND public_host_or_path ILIKE '%' || $1 || '%')
		   OR ($3 <> '' AND public_host_or_path = $3)
		LIMIT 1
	`, host, pathPrefix, uri).Scan(&serviceID, &accessMode, &maintenance)
	if err != nil {
		httpx.WriteError(w, http.StatusNotFound, "service not registered")
		return
	}
	if maintenance {
		httpx.WriteError(w, http.StatusServiceUnavailable, "service temporarily paused for maintenance")
		return
	}

	subjectKey, actorRole, allowed := h.resolveAccess(r, serviceID, accessMode)
	if !allowed {
		if actorRole == "anonymous" {
			httpx.WriteError(w, http.StatusUnauthorized, "authentication required")
		} else {
			httpx.WriteError(w, http.StatusForbidden, "access denied for this service")
		}
		return
	}

	remaining := "unlimited"
	if actorRole != "admin" {
		rem, ok := h.checkAndIncrementQuota(r, serviceID, actorRole, subjectKey)
		if !ok {
			httpx.WriteError(w, http.StatusTooManyRequests, "daily AI quota exceeded")
			return
		}
		if rem >= 0 {
			remaining = strconv.Itoa(rem)
		}
	}

	w.Header().Set("X-Auth-User", subjectKey)
	w.Header().Set("X-Auth-Role", actorRole)
	w.Header().Set("X-Service-Id", serviceID)
	w.Header().Set("X-Quota-Remaining", remaining)
	w.WriteHeader(http.StatusOK)
}

func (h *Handler) resolveAccess(r *http.Request, serviceID, accessMode string) (string, string, bool) {
	if c, err := r.Cookie("pth_session"); err == nil && c.Value != "" {
		var userID, email, role string
		var totpEnabled bool
		err := h.pool.QueryRow(r.Context(), `
			SELECT u.id::text, u.email, u.role, u.totp_enabled
			FROM user_sessions s
			JOIN users u ON u.id = s.user_id
			WHERE s.token_hash = $1 AND s.is_revoked = FALSE AND s.expires_at > NOW() AND u.is_active = TRUE
		`, crypto.HashToken(c.Value)).Scan(&userID, &email, &role, &totpEnabled)
		if err == nil {
			if role == "admin" && totpEnabled {
				return email, "admin", true
			}
			if accessMode == "public" {
				return email, "user", true
			}
			if accessMode == "specific_users" || accessMode == "recruiter" {
				var ok bool
				_ = h.pool.QueryRow(r.Context(), `
					SELECT EXISTS(SELECT 1 FROM service_acl WHERE service_id = $1 AND user_id = $2)
				`, serviceID, userID).Scan(&ok)
				return email, "user", ok
			}
			return email, "user", false
		}
	}

	if passID, label, ok := recruiter.ReadRecruiterCookie(r, h.cfg.SecretsEncryptionKey); ok {
		if accessMode == "recruiter" || accessMode == "public" {
			return "recruiter:" + label + ":" + passID, "recruiter", true
		}
		return "recruiter:" + label, "recruiter", false
	}

	if accessMode == "public" {
		return "anonymous", "anonymous", true
	}
	return "anonymous", "anonymous", false
}

func (h *Handler) checkAndIncrementQuota(r *http.Request, serviceID, role, subjectKey string) (int, bool) {
	var rpmLimit, dailyLimit, dailyTokenLimit int
	err := h.pool.QueryRow(r.Context(), `
		SELECT rpm_limit, daily_request_limit, daily_token_limit FROM ai_quotas
		WHERE service_id = $1 AND subject_type = $2
		LIMIT 1
	`, serviceID, role).Scan(&rpmLimit, &dailyLimit, &dailyTokenLimit)
	if err != nil {
		return -1, true // No quota configured for this service/role.
	}

	if h.rpm != nil && rpmLimit > 0 {
		if !h.rpm.Allow(serviceID+":"+subjectKey, rpmLimit) {
			return 0, false
		}
	}

	if dailyTokenLimit > 0 && h.tokenStore != nil {
		key := quota.DailyTokenKey(time.Now().UTC(), serviceID, subjectKey)
		if usedTokens, err := h.tokenStore.GetDailyTokens(r.Context(), key); err == nil && usedTokens >= int64(dailyTokenLimit) {
			return 0, false
		}
	}

	if dailyLimit <= 0 {
		return -1, true
	}

	var count int
	err = h.pool.QueryRow(r.Context(), `
		INSERT INTO ai_usage_daily (service_id, subject_key, usage_date, request_count)
		VALUES ($1, $2, CURRENT_DATE, 1)
		ON CONFLICT (service_id, subject_key, usage_date)
		DO UPDATE SET request_count = ai_usage_daily.request_count + 1
		RETURNING request_count
	`, serviceID, subjectKey).Scan(&count)
	if err != nil {
		return 0, false
	}
	if count > dailyLimit {
		return 0, false
	}
	return dailyLimit - count, true
}

// PortalApp represents a hosted app or demo visible in /portal/apps.
type PortalApp struct {
	ID               string   `json:"id"`
	Slug             string   `json:"slug"`
	Name             string   `json:"name"`
	Description      string   `json:"description"`
	PublicHostOrPath string   `json:"public_host_or_path"`
	MaintenanceMode  bool     `json:"maintenance_mode"`
	TechStack        []string `json:"tech_stack"`
	DailyLimit       *int     `json:"daily_limit,omitempty"`
}

// HandlePortalApps returns hosted apps accessible to the current User, Admin, or Recruiter Pass.
func (h *Handler) HandlePortalApps(w http.ResponseWriter, r *http.Request) {
	_, recLabel, isRecruiter := recruiter.ReadRecruiterCookie(r, h.cfg.SecretsEncryptionKey)

	var userID, role string
	if c, err := r.Cookie("pth_session"); err == nil && c.Value != "" {
		_ = h.pool.QueryRow(r.Context(), `
			SELECT u.id::text, u.role
			FROM user_sessions s
			JOIN users u ON u.id = s.user_id
			WHERE s.token_hash = $1 AND s.is_revoked = FALSE AND s.expires_at > NOW() AND u.is_active = TRUE
		`, crypto.HashToken(c.Value)).Scan(&userID, &role)
	}

	if userID == "" && !isRecruiter {
		httpx.WriteError(w, http.StatusUnauthorized, "authentication or recruiter pass required")
		return
	}

	rows, err := h.pool.Query(r.Context(), `
		SELECT p.id::text, p.slug, p.name, p.description, p.public_host_or_path, p.maintenance_mode, p.tech_stack, p.access_mode
		FROM projects_services p
		WHERE p.type = 'hosted_app'
		ORDER BY p.created_at DESC
	`)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to load portal apps")
		return
	}
	defer rows.Close()

	apps := make([]PortalApp, 0)
	for rows.Next() {
		var a PortalApp
		var stackRaw []byte
		var accessMode string
		if err := rows.Scan(&a.ID, &a.Slug, &a.Name, &a.Description, &a.PublicHostOrPath, &a.MaintenanceMode, &stackRaw, &accessMode); err != nil {
			continue
		}
		_ = json.Unmarshal(stackRaw, &a.TechStack)
		if a.TechStack == nil {
			a.TechStack = []string{}
		}

		allowed := false
		if role == "admin" || accessMode == "public" {
			allowed = true
		} else if isRecruiter && accessMode == "recruiter" {
			allowed = true
		} else if userID != "" && (accessMode == "specific_users" || accessMode == "recruiter") {
			_ = h.pool.QueryRow(r.Context(), `
				SELECT EXISTS(SELECT 1 FROM service_acl WHERE service_id = $1 AND user_id = $2)
			`, a.ID, userID).Scan(&allowed)
		}
		if allowed {
			apps = append(apps, a)
		}
	}

	principal := role
	if isRecruiter {
		principal = "recruiter (" + recLabel + ")"
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{
		"apps":      apps,
		"principal": principal,
	})
}

// HandleListSecrets returns masked environment variable keys for a service (Admin Level 3).
func (h *Handler) HandleListSecrets(w http.ResponseWriter, r *http.Request) {
	serviceID := r.PathValue("id")
	rows, err := h.pool.Query(r.Context(), `
		SELECT env_key, updated_at FROM service_secrets WHERE service_id = $1 ORDER BY env_key ASC
	`, serviceID)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to load secrets")
		return
	}
	defer rows.Close()

	type secretMeta struct {
		EnvKey    string    `json:"env_key"`
		UpdatedAt time.Time `json:"updated_at"`
	}
	list := make([]secretMeta, 0)
	for rows.Next() {
		var s secretMeta
		if err := rows.Scan(&s.EnvKey, &s.UpdatedAt); err == nil {
			list = append(list, s)
		}
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"secrets": list})
}

type upsertSecretRequest struct {
	EnvKey string `json:"env_key"`
	Value  string `json:"value"`
}

// HandleUpsertSecret encrypts and stores an environment secret for a service.
func (h *Handler) HandleUpsertSecret(w http.ResponseWriter, r *http.Request) {
	actor, _ := auth.CurrentUser(r.Context())
	serviceID := r.PathValue("id")

	var req upsertSecretRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	key := strings.ToUpper(strings.TrimSpace(req.EnvKey))
	if key == "" || req.Value == "" {
		httpx.WriteError(w, http.StatusBadRequest, "env_key and value are required")
		return
	}

	encVal, err := crypto.EncryptAESGCM(req.Value, h.cfg.SecretsEncryptionKey)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to encrypt secret")
		return
	}

	if _, err := h.pool.Exec(r.Context(), `
		INSERT INTO service_secrets (service_id, env_key, encrypted_value, updated_at)
		VALUES ($1, $2, $3, NOW())
		ON CONFLICT (service_id, env_key)
		DO UPDATE SET encrypted_value = EXCLUDED.encrypted_value, updated_at = NOW()
	`, serviceID, key, encVal); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to save secret")
		return
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "SERVICE_SECRET_UPDATED",
		TargetType:  "service",
		TargetID:    serviceID,
		IPAddress:   httpx.ClientIP(r),
		Metadata:    map[string]any{"env_key": key},
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "saved"})
}

// HandleDeleteSecret deletes a stored secret key for a service.
func (h *Handler) HandleDeleteSecret(w http.ResponseWriter, r *http.Request) {
	serviceID := r.PathValue("id")
	key := r.PathValue("key")
	_, _ = h.pool.Exec(r.Context(), `DELETE FROM service_secrets WHERE service_id = $1 AND env_key = $2`, serviceID, key)
	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

type quotaRule struct {
	SubjectType       string `json:"subject_type"`
	RPMLimit          int    `json:"rpm_limit"`
	DailyRequestLimit int    `json:"daily_request_limit"`
	DailyTokenLimit   int    `json:"daily_token_limit"`
}

// HandleListQuotas returns AI quota policies for a service.
func (h *Handler) HandleListQuotas(w http.ResponseWriter, r *http.Request) {
	serviceID := r.PathValue("id")
	rows, err := h.pool.Query(r.Context(), `
		SELECT subject_type, rpm_limit, daily_request_limit, daily_token_limit
		FROM ai_quotas WHERE service_id = $1 ORDER BY subject_type ASC
	`, serviceID)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to load quotas")
		return
	}
	defer rows.Close()

	list := make([]quotaRule, 0)
	for rows.Next() {
		var q quotaRule
		if err := rows.Scan(&q.SubjectType, &q.RPMLimit, &q.DailyRequestLimit, &q.DailyTokenLimit); err == nil {
			list = append(list, q)
		}
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"quotas": list})
}

// HandleUpsertQuota configures AI rate/daily limits for users or recruiters on a service.
func (h *Handler) HandleUpsertQuota(w http.ResponseWriter, r *http.Request) {
	actor, _ := auth.CurrentUser(r.Context())
	serviceID := r.PathValue("id")

	var req quotaRule
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	if req.SubjectType != "user" && req.SubjectType != "recruiter" {
		httpx.WriteError(w, http.StatusBadRequest, "subject_type must be user or recruiter")
		return
	}
	if req.DailyRequestLimit <= 0 {
		req.DailyRequestLimit = 50
	}
	if req.RPMLimit <= 0 {
		req.RPMLimit = 10
	}
	if req.DailyTokenLimit <= 0 {
		req.DailyTokenLimit = 100000
	}

	_, err := h.pool.Exec(r.Context(), `
		DELETE FROM ai_quotas WHERE service_id = $1 AND subject_type = $2 AND user_id IS NULL
	`, serviceID, req.SubjectType)
	if err == nil {
		_, err = h.pool.Exec(r.Context(), `
			INSERT INTO ai_quotas (service_id, subject_type, rpm_limit, daily_request_limit, daily_token_limit)
			VALUES ($1, $2, $3, $4, $5)
		`, serviceID, req.SubjectType, req.RPMLimit, req.DailyRequestLimit, req.DailyTokenLimit)
	}
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to save quota")
		return
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "AI_QUOTA_UPDATED",
		TargetType:  "service",
		TargetID:    serviceID,
		IPAddress:   httpx.ClientIP(r),
		Metadata:    map[string]any{"subject_type": req.SubjectType, "daily_limit": req.DailyRequestLimit},
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "saved"})
}

// HandleRedeploy performs Level 3 one-click Pull & Restart for a linked service container.
func (h *Handler) HandleRedeploy(w http.ResponseWriter, r *http.Request) {
	if h.docker == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "docker proxy unavailable")
		return
	}
	actor, _ := auth.CurrentUser(r.Context())
	serviceID := r.PathValue("id")

	var containerName string
	if err := h.pool.QueryRow(r.Context(), `SELECT container_name FROM projects_services WHERE id = $1`, serviceID).Scan(&containerName); err != nil || containerName == "" {
		httpx.WriteError(w, http.StatusBadRequest, "no container linked to this service")
		return
	}

	imageRef, err := h.docker.PullAndRestart(r.Context(), containerName)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "SERVICE_REDEPLOYED",
		TargetType:  "service",
		TargetID:    serviceID,
		IPAddress:   httpx.ClientIP(r),
		Metadata:    map[string]any{"container": containerName, "image": imageRef},
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "redeployed", "image": imageRef})
}

type quotaReportRequest struct {
	UserID           string `json:"user_id"`
	ServiceID        string `json:"service_id"`
	PromptTokens     int64  `json:"prompt_tokens"`
	CompletionTokens int64  `json:"completion_tokens"`
}

// HandleReportQuota handles POST /internal/quota/report from Hosted Micro-Apps on internal-net/apps-net.
func (h *Handler) HandleReportQuota(w http.ResponseWriter, r *http.Request) {
	secret := r.Header.Get("X-Internal-Secret")
	if h.cfg.InternalSharedSecret == "" ||
		subtle.ConstantTimeCompare([]byte(secret), []byte(h.cfg.InternalSharedSecret)) != 1 {
		httpx.WriteError(w, http.StatusUnauthorized, "invalid internal secret")
		return
	}

	var req quotaReportRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	req.UserID = strings.TrimSpace(req.UserID)
	req.ServiceID = strings.TrimSpace(req.ServiceID)
	if req.UserID == "" || req.ServiceID == "" {
		httpx.WriteError(w, http.StatusBadRequest, "user_id and service_id are required")
		return
	}
	if req.PromptTokens < 0 || req.CompletionTokens < 0 {
		httpx.WriteError(w, http.StatusBadRequest, "token counts must be non-negative")
		return
	}

	delta := req.PromptTokens + req.CompletionTokens
	now := time.Now().UTC()
	key := quota.DailyTokenKey(now, req.ServiceID, req.UserID)
	ttl := quota.SecondsUntilMidnightUTC(now)

	var totalTokens int64
	if h.tokenStore != nil {
		var err error
		totalTokens, err = h.tokenStore.IncrDailyTokens(r.Context(), key, delta, ttl)
		if err != nil {
			httpx.WriteError(w, http.StatusServiceUnavailable, "failed to record token usage")
			return
		}
	}

	var tokenLimit int64
	if h.pool != nil {
		_, _ = h.pool.Exec(r.Context(), `
			INSERT INTO ai_usage_daily (service_id, subject_key, usage_date, request_count, tokens_used)
			VALUES ($1, $2, CURRENT_DATE, 0, $3)
			ON CONFLICT (service_id, subject_key, usage_date)
			DO UPDATE SET tokens_used = ai_usage_daily.tokens_used + EXCLUDED.tokens_used
		`, req.ServiceID, req.UserID, delta)

		subjectType := "user"
		if strings.HasPrefix(req.UserID, "recruiter:") {
			subjectType = "recruiter"
		}
		_ = h.pool.QueryRow(r.Context(), `
			SELECT daily_token_limit FROM ai_quotas
			WHERE service_id = $1 AND subject_type = $2
			LIMIT 1
		`, req.ServiceID, subjectType).Scan(&tokenLimit)
	}

	exhausted := tokenLimit > 0 && totalTokens >= tokenLimit
	if exhausted {
		if h.onQuotaExhaust != nil {
			h.onQuotaExhaust(r.Context(), req.ServiceID, req.UserID, totalTokens, tokenLimit)
		}
		if h.pool != nil {
			audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
				ActorType:  "system",
				Action:     "QUOTA_EXHAUSTED",
				TargetType: "service",
				TargetID:   req.ServiceID,
				IPAddress:  httpx.ClientIP(r),
				Metadata: map[string]any{
					"user_id":      req.UserID,
					"tokens_used":  totalTokens,
					"token_limit":  tokenLimit,
					"last_delta":   delta,
				},
			})
		}
	}

	httpx.WriteJSON(w, http.StatusOK, map[string]any{
		"status":             "recorded",
		"total_tokens_today": totalTokens,
		"token_limit":        tokenLimit,
		"exhausted":          exhausted,
	})
}
