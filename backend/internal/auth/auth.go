package auth

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/pquerna/otp/totp"

	"github.com/alinekoeerad/personal-tech-hub/backend/internal/audit"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/config"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/crypto"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/httpx"
)

const (
	sessionCookieName = "pth_session"
	pendingCookieName = "pth_pending_2fa"
)

type contextKey string

const userContextKey contextKey = "auth_user"

// User represents an authenticated session principal.
type User struct {
	ID          string `json:"id"`
	Email       string `json:"email"`
	Role        string `json:"role"`
	TOTPEnabled bool   `json:"totp_enabled"`
	IsActive    bool   `json:"is_active"`
}

// Handler serves authentication, 2FA, recovery code, and session endpoints.
type Handler struct {
	pool   *pgxpool.Pool
	cfg    config.Config
	logger *slog.Logger
}

// NewHandler constructs an auth Handler.
func NewHandler(pool *pgxpool.Pool, cfg config.Config, logger *slog.Logger) *Handler {
	return &Handler{pool: pool, cfg: cfg, logger: logger}
}

// CurrentUser retrieves the authenticated User from request context.
func CurrentUser(ctx context.Context) (User, bool) {
	u, ok := ctx.Value(userContextKey).(User)
	return u, ok
}

// RequireAuth validates the session cookie against PostgreSQL user_sessions.
func (h *Handler) RequireAuth(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if h.pool == nil {
			httpx.WriteError(w, http.StatusServiceUnavailable, "database unavailable")
			return
		}

		cookie, err := r.Cookie(sessionCookieName)
		if err != nil || cookie.Value == "" {
			httpx.WriteError(w, http.StatusUnauthorized, "authentication required")
			return
		}

		tokenHash := crypto.HashToken(cookie.Value)
		var u User
		err = h.pool.QueryRow(r.Context(), `
			SELECT u.id::text, u.email, u.role, u.totp_enabled, u.is_active
			FROM user_sessions s
			JOIN users u ON u.id = s.user_id
			WHERE s.token_hash = $1
			  AND s.is_revoked = FALSE
			  AND s.expires_at > NOW()
			  AND u.is_active = TRUE
		`, tokenHash).Scan(&u.ID, &u.Email, &u.Role, &u.TOTPEnabled, &u.IsActive)
		if err != nil {
			httpx.WriteError(w, http.StatusUnauthorized, "invalid or expired session")
			return
		}

		ctx := context.WithValue(r.Context(), userContextKey, u)
		next(w, r.WithContext(ctx))
	}
}

// RequireAdmin enforces an authenticated admin session with TOTP 2FA enabled.
func (h *Handler) RequireAdmin(next http.HandlerFunc) http.HandlerFunc {
	return h.RequireAuth(func(w http.ResponseWriter, r *http.Request) {
		u, ok := CurrentUser(r.Context())
		if !ok || u.Role != "admin" || !u.TOTPEnabled {
			httpx.WriteError(w, http.StatusForbidden, "admin access with 2FA required")
			return
		}
		next(w, r)
	})
}

type loginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

// HandleLogin authenticates credentials; admins are routed through mandatory TOTP 2FA.
func (h *Handler) HandleLogin(w http.ResponseWriter, r *http.Request) {
	if h.pool == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "database unavailable")
		return
	}

	var req loginRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	email := strings.ToLower(strings.TrimSpace(req.Email))
	if email == "" || req.Password == "" {
		httpx.WriteError(w, http.StatusBadRequest, "email and password are required")
		return
	}

	var u User
	var passwordHash string
	err := h.pool.QueryRow(r.Context(), `
		SELECT id::text, email, password_hash, role, totp_enabled, is_active
		FROM users
		WHERE email = $1
	`, email).Scan(&u.ID, &u.Email, &passwordHash, &u.Role, &u.TOTPEnabled, &u.IsActive)

	ip := httpx.ClientIP(r)
	if err != nil || !u.IsActive {
		audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
			ActorType: "anonymous",
			Action:    "LOGIN_FAILED",
			IPAddress: ip,
			Metadata:  map[string]any{"email": email},
		})
		httpx.WriteError(w, http.StatusUnauthorized, "invalid credentials")
		return
	}

	valid, err := crypto.VerifyPassword(req.Password, passwordHash)
	if err != nil || !valid {
		audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
			ActorUserID: &u.ID,
			ActorType:   u.Role,
			Action:      "LOGIN_FAILED",
			IPAddress:   ip,
		})
		httpx.WriteError(w, http.StatusUnauthorized, "invalid credentials")
		return
	}

	if u.Role == "admin" {
		if err := h.setPending2FACookie(w, u.ID); err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, "failed to initialize 2FA challenge")
			return
		}
		status := "totp_required"
		if !u.TOTPEnabled {
			status = "totp_setup_required"
		}
		httpx.WriteJSON(w, http.StatusOK, map[string]any{"status": status})
		return
	}

	if err := h.issueSession(r.Context(), w, r, u.ID); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to create session")
		return
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &u.ID,
		ActorType:   u.Role,
		Action:      "LOGIN_SUCCESS",
		IPAddress:   ip,
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]any{
		"status": "authenticated",
		"user":   u,
	})
}

// Handle2FASetup generates a TOTP secret for an admin completing initial 2FA setup.
func (h *Handler) Handle2FASetup(w http.ResponseWriter, r *http.Request) {
	if h.pool == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "database unavailable")
		return
	}

	userID, ok := h.readPending2FACookie(r)
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "2FA setup session expired")
		return
	}

	var email string
	var role string
	var totpEnabled bool
	err := h.pool.QueryRow(r.Context(), `
		SELECT email, role, totp_enabled FROM users WHERE id = $1 AND is_active = TRUE
	`, userID).Scan(&email, &role, &totpEnabled)
	if err != nil || role != "admin" {
		httpx.WriteError(w, http.StatusForbidden, "admin account required")
		return
	}
	if totpEnabled {
		httpx.WriteError(w, http.StatusBadRequest, "2FA is already enabled")
		return
	}

	key, err := totp.Generate(totp.GenerateOpts{
		Issuer:      "Personal Tech Hub",
		AccountName: email,
	})
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to generate TOTP secret")
		return
	}

	encSecret, err := crypto.EncryptAESGCM(key.Secret(), h.cfg.SecretsEncryptionKey)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to encrypt TOTP secret")
		return
	}

	if _, err := h.pool.Exec(r.Context(), `
		UPDATE users SET totp_secret_enc = $1, updated_at = NOW() WHERE id = $2
	`, encSecret, userID); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to store TOTP secret")
		return
	}

	httpx.WriteJSON(w, http.StatusOK, map[string]string{
		"secret":      key.Secret(),
		"otpauth_url": key.URL(),
	})
}

type totpCodeRequest struct {
	Code string `json:"code"`
}

// Handle2FAEnable verifies the first TOTP code, enables 2FA, and returns 10 one-time recovery codes.
func (h *Handler) Handle2FAEnable(w http.ResponseWriter, r *http.Request) {
	if h.pool == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "database unavailable")
		return
	}

	userID, ok := h.readPending2FACookie(r)
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "2FA session expired")
		return
	}

	var req totpCodeRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	code := strings.TrimSpace(req.Code)

	var u User
	var encSecret *string
	err := h.pool.QueryRow(r.Context(), `
		SELECT id::text, email, role, totp_enabled, is_active, totp_secret_enc
		FROM users WHERE id = $1 AND is_active = TRUE
	`, userID).Scan(&u.ID, &u.Email, &u.Role, &u.TOTPEnabled, &u.IsActive, &encSecret)
	if err != nil || u.Role != "admin" || encSecret == nil {
		httpx.WriteError(w, http.StatusBadRequest, "2FA setup not initialized")
		return
	}

	secret, err := crypto.DecryptAESGCM(*encSecret, h.cfg.SecretsEncryptionKey)
	if err != nil || !totp.Validate(code, secret) {
		httpx.WriteError(w, http.StatusUnauthorized, "invalid verification code")
		return
	}

	recoveryCodes, err := crypto.GenerateRecoveryCodes(10)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to generate recovery codes")
		return
	}

	tx, err := h.pool.Begin(r.Context())
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "database error")
		return
	}
	defer func() { _ = tx.Rollback(r.Context()) }()

	if _, err := tx.Exec(r.Context(), `
		UPDATE users SET totp_enabled = TRUE, updated_at = NOW() WHERE id = $1
	`, u.ID); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to enable 2FA")
		return
	}

	if _, err := tx.Exec(r.Context(), `DELETE FROM user_recovery_codes WHERE user_id = $1`, u.ID); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to reset recovery codes")
		return
	}

	for _, rc := range recoveryCodes {
		rcHash := crypto.HashToken(strings.ToUpper(strings.TrimSpace(rc)))
		if _, err := tx.Exec(r.Context(), `
			INSERT INTO user_recovery_codes (user_id, code_hash) VALUES ($1, $2)
		`, u.ID, rcHash); err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, "failed to save recovery codes")
			return
		}
	}

	if err := tx.Commit(r.Context()); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to commit 2FA setup")
		return
	}

	u.TOTPEnabled = true
	h.clearPending2FACookie(w)
	if err := h.issueSession(r.Context(), w, r, u.ID); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to create session")
		return
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &u.ID,
		ActorType:   "admin",
		Action:      "ADMIN_2FA_ENABLED",
		IPAddress:   httpx.ClientIP(r),
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]any{
		"status":         "authenticated",
		"user":           u,
		"recovery_codes": recoveryCodes,
	})
}

type verify2FARequest struct {
	Code         string `json:"code"`
	RecoveryCode string `json:"recovery_code"`
}

// Handle2FAVerify validates an admin's TOTP code or one-time recovery code.
func (h *Handler) Handle2FAVerify(w http.ResponseWriter, r *http.Request) {
	if h.pool == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "database unavailable")
		return
	}

	userID, ok := h.readPending2FACookie(r)
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "2FA session expired")
		return
	}

	var req verify2FARequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	var u User
	var encSecret *string
	err := h.pool.QueryRow(r.Context(), `
		SELECT id::text, email, role, totp_enabled, is_active, totp_secret_enc
		FROM users WHERE id = $1 AND is_active = TRUE
	`, userID).Scan(&u.ID, &u.Email, &u.Role, &u.TOTPEnabled, &u.IsActive, &encSecret)
	if err != nil || u.Role != "admin" || !u.TOTPEnabled || encSecret == nil {
		httpx.WriteError(w, http.StatusUnauthorized, "invalid 2FA state")
		return
	}

	ip := httpx.ClientIP(r)
	action := "ADMIN_2FA_VERIFIED"

	if rc := strings.ToUpper(strings.TrimSpace(req.RecoveryCode)); rc != "" {
		rcHash := crypto.HashToken(rc)
		tag, err := h.pool.Exec(r.Context(), `
			UPDATE user_recovery_codes
			SET is_used = TRUE, used_at = NOW()
			WHERE user_id = $1 AND code_hash = $2 AND is_used = FALSE
		`, u.ID, rcHash)
		if err != nil || tag.RowsAffected() != 1 {
			audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
				ActorUserID: &u.ID,
				ActorType:   "admin",
				Action:      "ADMIN_RECOVERY_CODE_FAILED",
				IPAddress:   ip,
			})
			httpx.WriteError(w, http.StatusUnauthorized, "invalid or used recovery code")
			return
		}
		action = "ADMIN_RECOVERY_CODE_USED"
	} else {
		secret, err := crypto.DecryptAESGCM(*encSecret, h.cfg.SecretsEncryptionKey)
		if err != nil || !totp.Validate(strings.TrimSpace(req.Code), secret) {
			audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
				ActorUserID: &u.ID,
				ActorType:   "admin",
				Action:      "ADMIN_2FA_FAILED",
				IPAddress:   ip,
			})
			httpx.WriteError(w, http.StatusUnauthorized, "invalid 2FA code")
			return
		}
	}

	h.clearPending2FACookie(w)
	if err := h.issueSession(r.Context(), w, r, u.ID); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to create session")
		return
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &u.ID,
		ActorType:   "admin",
		Action:      action,
		IPAddress:   ip,
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]any{
		"status": "authenticated",
		"user":   u,
	})
}

// HandleMe returns the currently authenticated user.
func (h *Handler) HandleMe(w http.ResponseWriter, r *http.Request) {
	u, ok := CurrentUser(r.Context())
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "authentication required")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"user": u})
}

// HandleLogout revokes the current session and clears the session cookie.
func (h *Handler) HandleLogout(w http.ResponseWriter, r *http.Request) {
	if h.pool != nil {
		if cookie, err := r.Cookie(sessionCookieName); err == nil && cookie.Value != "" {
			tokenHash := crypto.HashToken(cookie.Value)
			_, _ = h.pool.Exec(r.Context(), `
				UPDATE user_sessions SET is_revoked = TRUE WHERE token_hash = $1
			`, tokenHash)
		}
	}
	h.clearSessionCookie(w)
	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "logged_out"})
}

// HandleRevokeAllSessions revokes all active sessions for the authenticated user.
func (h *Handler) HandleRevokeAllSessions(w http.ResponseWriter, r *http.Request) {
	u, ok := CurrentUser(r.Context())
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "authentication required")
		return
	}

	if _, err := h.pool.Exec(r.Context(), `
		UPDATE user_sessions SET is_revoked = TRUE WHERE user_id = $1 AND is_revoked = FALSE
	`, u.ID); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to revoke sessions")
		return
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &u.ID,
		ActorType:   u.Role,
		Action:      "SESSIONS_REVOKED_ALL",
		IPAddress:   httpx.ClientIP(r),
	})

	h.clearSessionCookie(w)
	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "all_sessions_revoked"})
}

type changePasswordRequest struct {
	CurrentPassword string `json:"current_password"`
	NewPassword     string `json:"new_password"`
}

// HandleChangePassword lets an authenticated user update their password and revokes other sessions.
func (h *Handler) HandleChangePassword(w http.ResponseWriter, r *http.Request) {
	u, ok := CurrentUser(r.Context())
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "authentication required")
		return
	}

	var req changePasswordRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	if len(req.NewPassword) < 8 {
		httpx.WriteError(w, http.StatusBadRequest, "new password must be at least 8 characters")
		return
	}

	var currentHash string
	if err := h.pool.QueryRow(r.Context(), `SELECT password_hash FROM users WHERE id = $1`, u.ID).Scan(&currentHash); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to verify user")
		return
	}

	valid, err := crypto.VerifyPassword(req.CurrentPassword, currentHash)
	if err != nil || !valid {
		httpx.WriteError(w, http.StatusUnauthorized, "current password is incorrect")
		return
	}

	newHash, err := crypto.HashPassword(req.NewPassword)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	if _, err := h.pool.Exec(r.Context(), `
		UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2
	`, newHash, u.ID); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to update password")
		return
	}

	if cookie, err := r.Cookie(sessionCookieName); err == nil && cookie.Value != "" {
		currentTokenHash := crypto.HashToken(cookie.Value)
		_, _ = h.pool.Exec(r.Context(), `
			UPDATE user_sessions SET is_revoked = TRUE WHERE user_id = $1 AND token_hash <> $2
		`, u.ID, currentTokenHash)
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &u.ID,
		ActorType:   u.Role,
		Action:      "PASSWORD_CHANGED",
		IPAddress:   httpx.ClientIP(r),
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "password_updated"})
}

func (h *Handler) issueSession(ctx context.Context, w http.ResponseWriter, r *http.Request, userID string) error {
	rawToken, err := crypto.GenerateToken(32)
	if err != nil {
		return err
	}

	tokenHash := crypto.HashToken(rawToken)
	expiresAt := time.Now().UTC().Add(time.Duration(h.cfg.SessionTTLHours) * time.Hour)

	_, err = h.pool.Exec(ctx, `
		INSERT INTO user_sessions (user_id, token_hash, ip_address, user_agent, expires_at)
		VALUES ($1, $2, $3, $4, $5)
	`, userID, tokenHash, httpx.ClientIP(r), r.UserAgent(), expiresAt)
	if err != nil {
		return err
	}

	http.SetCookie(w, &http.Cookie{
		Name:     sessionCookieName,
		Value:    rawToken,
		Path:     "/",
		Expires:  expiresAt,
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		Secure:   h.cfg.AppEnv == "production",
	})
	return nil
}

func (h *Handler) setPending2FACookie(w http.ResponseWriter, userID string) error {
	payload := fmtPendingPayload(userID, time.Now().UTC().Add(10*time.Minute))
	enc, err := crypto.EncryptAESGCM(payload, h.cfg.SecretsEncryptionKey)
	if err != nil {
		return err
	}
	http.SetCookie(w, &http.Cookie{
		Name:     pendingCookieName,
		Value:    enc,
		Path:     "/",
		MaxAge:   600,
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		Secure:   h.cfg.AppEnv == "production",
	})
	return nil
}

func (h *Handler) readPending2FACookie(r *http.Request) (string, bool) {
	cookie, err := r.Cookie(pendingCookieName)
	if err != nil || cookie.Value == "" {
		return "", false
	}
	plain, err := crypto.DecryptAESGCM(cookie.Value, h.cfg.SecretsEncryptionKey)
	if err != nil {
		return "", false
	}
	userID, exp, err := parsePendingPayload(plain)
	if err != nil || time.Now().UTC().After(exp) {
		return "", false
	}
	return userID, true
}

func (h *Handler) clearPending2FACookie(w http.ResponseWriter) {
	http.SetCookie(w, &http.Cookie{
		Name:     pendingCookieName,
		Value:    "",
		Path:     "/",
		MaxAge:   -1,
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		Secure:   h.cfg.AppEnv == "production",
	})
}

func (h *Handler) clearSessionCookie(w http.ResponseWriter) {
	http.SetCookie(w, &http.Cookie{
		Name:     sessionCookieName,
		Value:    "",
		Path:     "/",
		MaxAge:   -1,
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		Secure:   h.cfg.AppEnv == "production",
	})
}

func fmtPendingPayload(userID string, exp time.Time) string {
	return userID + "|" + exp.Format(time.RFC3339)
}

func parsePendingPayload(plain string) (string, time.Time, error) {
	parts := strings.Split(plain, "|")
	if len(parts) != 2 || parts[0] == "" {
		return "", time.Time{}, errors.New("invalid pending payload")
	}
	exp, err := time.Parse(time.RFC3339, parts[1])
	if err != nil {
		return "", time.Time{}, err
	}
	return parts[0], exp, nil
}
