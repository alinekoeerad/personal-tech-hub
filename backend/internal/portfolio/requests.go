package portfolio

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"github.com/alinekoeerad/personal-tech-hub/backend/internal/audit"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/auth"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/crypto"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/httpx"
)

// AccessRequest represents a visitor's request to access a hosted demo or admin panel.
type AccessRequest struct {
	ID               string    `json:"id"`
	ServiceID        string    `json:"service_id"`
	ProjectName      string    `json:"project_name"`
	ProjectSlug      string    `json:"project_slug"`
	RequesterName    string    `json:"requester_name"`
	RequesterContact string    `json:"requester_contact"`
	Message          string    `json:"message"`
	Status           string    `json:"status"`
	RecruiterPassID  *string   `json:"recruiter_pass_id,omitempty"`
	AdminNote        string    `json:"admin_note"`
	CreatedAt        time.Time `json:"created_at"`
	UpdatedAt        time.Time `json:"updated_at"`
}

type createAccessRequestBody struct {
	RequesterName    string `json:"requester_name"`
	RequesterContact string `json:"requester_contact"`
	Message          string `json:"message"`
}

// HandlePublicCreateAccessRequest records a visitor's demo access request and notifies Telegram.
func (h *Handler) HandlePublicCreateAccessRequest(w http.ResponseWriter, r *http.Request) {
	slug := strings.TrimSpace(r.PathValue("slug"))
	if slug == "" {
		httpx.WriteError(w, http.StatusBadRequest, "project slug is required")
		return
	}

	var req createAccessRequestBody
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	name := strings.TrimSpace(req.RequesterName)
	contact := strings.TrimSpace(req.RequesterContact)
	msg := strings.TrimSpace(req.Message)

	if len(name) < 1 || len(name) > 120 {
		httpx.WriteError(w, http.StatusBadRequest, "requester_name must be between 1 and 120 characters")
		return
	}
	if len(contact) < 1 || len(contact) > 160 {
		httpx.WriteError(w, http.StatusBadRequest, "requester_contact must be between 1 and 160 characters")
		return
	}
	if len(msg) > 1000 {
		httpx.WriteError(w, http.StatusBadRequest, "message must be 1000 characters or less")
		return
	}

	var serviceID, projectName string
	var allowRequest bool
	err := h.pool.QueryRow(r.Context(), `
		SELECT id::text, name, allow_access_request
		FROM projects_services
		WHERE slug = $1 AND (show_in_portfolio = TRUE OR access_mode = 'public') AND maintenance_mode = FALSE
		LIMIT 1
	`, slug).Scan(&serviceID, &projectName, &allowRequest)
	if err != nil {
		httpx.WriteError(w, http.StatusNotFound, "project not found")
		return
	}
	if !allowRequest {
		httpx.WriteError(w, http.StatusForbidden, "access requests are disabled for this project")
		return
	}

	ip := httpx.ClientIP(r)
	var id string
	err = h.pool.QueryRow(r.Context(), `
		INSERT INTO access_requests (service_id, requester_name, requester_contact, message, ip_address)
		VALUES ($1, $2, $3, $4, $5)
		RETURNING id::text
	`, serviceID, name, contact, msg, ip).Scan(&id)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to save access request")
		return
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorType:  "public",
		Action:     "ACCESS_REQUEST_CREATED",
		TargetType: "access_request",
		TargetID:   id,
		IPAddress:  ip,
		Metadata: map[string]any{
			"project_slug": slug,
			"project_name": projectName,
		},
	})

	if h.notifier != nil {
		notifier := h.notifier
		go func() {
			ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
			defer cancel()
			_ = notifier.SendAccessRequest(ctx, projectName, name, contact, msg)
		}()
	}

	httpx.WriteJSON(w, http.StatusCreated, map[string]string{
		"id":     id,
		"status": "pending",
	})
}

// HandleAdminListAccessRequests lists all access requests and the pending count.
func (h *Handler) HandleAdminListAccessRequests(w http.ResponseWriter, r *http.Request) {
	rows, err := h.pool.Query(r.Context(), `
		SELECT ar.id::text, ar.service_id::text, p.name, p.slug,
		       ar.requester_name, ar.requester_contact, ar.message,
		       ar.status, ar.recruiter_pass_id::text, ar.admin_note,
		       ar.created_at, ar.updated_at
		FROM access_requests ar
		JOIN projects_services p ON p.id = ar.service_id
		ORDER BY
			CASE ar.status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END ASC,
			ar.created_at DESC
	`)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to list access requests")
		return
	}
	defer rows.Close()

	list := make([]AccessRequest, 0)
	pendingCount := 0
	for rows.Next() {
		var item AccessRequest
		if err := rows.Scan(
			&item.ID, &item.ServiceID, &item.ProjectName, &item.ProjectSlug,
			&item.RequesterName, &item.RequesterContact, &item.Message,
			&item.Status, &item.RecruiterPassID, &item.AdminNote,
			&item.CreatedAt, &item.UpdatedAt,
		); err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, "failed to read access requests")
			return
		}
		if item.Status == "pending" {
			pendingCount++
		}
		list = append(list, item)
	}

	httpx.WriteJSON(w, http.StatusOK, map[string]any{
		"requests":      list,
		"pending_count": pendingCount,
	})
}

type approveRequestBody struct {
	MaxUses           int      `json:"max_uses"`
	ValidDays         int      `json:"valid_days"`
	AdminNote         string   `json:"admin_note"`
	AllowedServiceIDs []string `json:"allowed_service_ids"`
}

// HandleAdminApproveAccessRequest approves a request and generates a scoped Recruiter Pass.
func (h *Handler) HandleAdminApproveAccessRequest(w http.ResponseWriter, r *http.Request) {
	actor, _ := auth.CurrentUser(r.Context())
	id := r.PathValue("id")

	var req approveRequestBody
	_ = json.NewDecoder(r.Body).Decode(&req)
	if req.MaxUses <= 0 {
		req.MaxUses = 15
	}
	if req.ValidDays <= 0 {
		req.ValidDays = 7
	}

	var serviceID, requesterName, projectName string
	err := h.pool.QueryRow(r.Context(), `
		SELECT ar.service_id::text, ar.requester_name, p.name
		FROM access_requests ar
		JOIN projects_services p ON p.id = ar.service_id
		WHERE ar.id = $1
	`, id).Scan(&serviceID, &requesterName, &projectName)
	if err != nil {
		httpx.WriteError(w, http.StatusNotFound, "access request not found")
		return
	}

	rawToken, err := crypto.GenerateToken(24)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to generate pass token")
		return
	}
	tokenHash := crypto.HashToken(rawToken)
	expiresAt := time.Now().UTC().Add(time.Duration(req.ValidDays) * 24 * time.Hour)
	label := strings.TrimSpace(requesterName) + " (" + strings.TrimSpace(projectName) + ")"

	seen := make(map[string]struct{})
	allowed := make([]string, 0, len(req.AllowedServiceIDs))
	for _, rawID := range req.AllowedServiceIDs {
		trimmed := strings.TrimSpace(rawID)
		if trimmed == "" {
			continue
		}
		if _, dup := seen[trimmed]; !dup {
			seen[trimmed] = struct{}{}
			allowed = append(allowed, trimmed)
		}
	}
	if len(allowed) == 0 {
		allowed = []string{serviceID}
	}
	svcJSON, _ := json.Marshal(allowed)

	var passID string
	err = h.pool.QueryRow(r.Context(), `
		INSERT INTO recruiter_passes (label, token_hash, allowed_service_ids, max_uses, expires_at)
		VALUES ($1, $2, $3, $4, $5)
		RETURNING id::text
	`, label, tokenHash, svcJSON, req.MaxUses, expiresAt).Scan(&passID)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to create recruiter pass")
		return
	}

	if _, err := h.pool.Exec(r.Context(), `
		UPDATE access_requests
		SET status = 'approved',
		    recruiter_pass_id = $1,
		    admin_note = $2,
		    updated_at = NOW()
		WHERE id = $3
	`, passID, strings.TrimSpace(req.AdminNote), id); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to update access request")
		return
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "ACCESS_REQUEST_APPROVED",
		TargetType:  "access_request",
		TargetID:    id,
		IPAddress:   httpx.ClientIP(r),
		Metadata: map[string]any{
			"recruiter_pass_id":   passID,
			"project_name":        projectName,
			"allowed_service_ids": allowed,
		},
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]any{
		"status":              "approved",
		"pass_id":             passID,
		"token":               rawToken,
		"path":                "/pass/" + rawToken,
		"expires_at":          expiresAt,
		"allowed_service_ids": allowed,
	})
}

type rejectRequestBody struct {
	AdminNote string `json:"admin_note"`
}

// HandleAdminRejectAccessRequest marks an access request as rejected.
func (h *Handler) HandleAdminRejectAccessRequest(w http.ResponseWriter, r *http.Request) {
	actor, _ := auth.CurrentUser(r.Context())
	id := r.PathValue("id")

	var req rejectRequestBody
	_ = json.NewDecoder(r.Body).Decode(&req)

	tag, err := h.pool.Exec(r.Context(), `
		UPDATE access_requests
		SET status = 'rejected',
		    admin_note = $1,
		    updated_at = NOW()
		WHERE id = $2
	`, strings.TrimSpace(req.AdminNote), id)
	if err != nil || tag.RowsAffected() == 0 {
		httpx.WriteError(w, http.StatusNotFound, "access request not found")
		return
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "ACCESS_REQUEST_REJECTED",
		TargetType:  "access_request",
		TargetID:    id,
		IPAddress:   httpx.ClientIP(r),
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "rejected"})
}
