package services

import (
	"encoding/json"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/alinekoeerad/personal-tech-hub/backend/internal/audit"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/auth"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/dockerops"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/httpx"
)

// ACLEntry represents a user granted access to a service.
type ACLEntry struct {
	UserID     string `json:"user_id"`
	Email      string `json:"email"`
	Permission string `json:"permission"`
}

// ServiceRecord represents a registered project/service enriched with live Docker state.
type ServiceRecord struct {
	ID                string     `json:"id"`
	Slug              string     `json:"slug"`
	Name              string     `json:"name"`
	Description       string     `json:"description"`
	Type              string     `json:"type"`
	AccessMode        string     `json:"access_mode"`
	InternalURL       string     `json:"internal_url"`
	PublicHostOrPath  string     `json:"public_host_or_path"`
	ContainerName     string     `json:"container_name"`
	MaintenanceMode   bool       `json:"maintenance_mode"`
	TechStack         []string   `json:"tech_stack"`
	GithubURL         string     `json:"github_url"`
	ShowInPortfolio   bool       `json:"show_in_portfolio"`
	LiveState         string     `json:"live_state"`
	LiveStatus        string     `json:"live_status"`
	ACL               []ACLEntry `json:"acl"`
	CreatedAt         time.Time  `json:"created_at"`
	UpdatedAt         time.Time  `json:"updated_at"`
}

// Handler serves Admin Level 1 & Level 2 service registry and Docker control endpoints.
type Handler struct {
	pool   *pgxpool.Pool
	docker *dockerops.Client
	logger *slog.Logger
}

// NewHandler constructs a services Handler.
func NewHandler(pool *pgxpool.Pool, docker *dockerops.Client, logger *slog.Logger) *Handler {
	return &Handler{pool: pool, docker: docker, logger: logger}
}

// HandleList returns all registered services with live container state, ACLs, and discovered containers.
func (h *Handler) HandleList(w http.ResponseWriter, r *http.Request) {
	rows, err := h.pool.Query(r.Context(), `
		SELECT id::text, slug, name, description, type, access_mode,
		       internal_url, public_host_or_path, container_name, maintenance_mode,
		       tech_stack, github_url, show_in_portfolio, created_at, updated_at
		FROM projects_services
		ORDER BY created_at DESC
	`)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to list services")
		return
	}
	defer rows.Close()

	var containers []dockerops.ContainerInfo
	containerMap := make(map[string]dockerops.ContainerInfo)
	if h.docker != nil {
		if list, err := h.docker.ListContainers(r.Context()); err == nil {
			containers = list
			for _, c := range list {
				containerMap[c.Name] = c
			}
		}
	}

	services := make([]ServiceRecord, 0)
	indexByID := make(map[string]int)
	for rows.Next() {
		var s ServiceRecord
		var stackRaw []byte
		if err := rows.Scan(
			&s.ID, &s.Slug, &s.Name, &s.Description, &s.Type, &s.AccessMode,
			&s.InternalURL, &s.PublicHostOrPath, &s.ContainerName, &s.MaintenanceMode,
			&stackRaw, &s.GithubURL, &s.ShowInPortfolio, &s.CreatedAt, &s.UpdatedAt,
		); err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, "failed to read service row")
			return
		}
		_ = json.Unmarshal(stackRaw, &s.TechStack)
		if s.TechStack == nil {
			s.TechStack = []string{}
		}
		s.ACL = []ACLEntry{}
		s.LiveState = "unlinked"
		s.LiveStatus = "No container linked"
		if s.ContainerName != "" {
			if c, ok := containerMap[s.ContainerName]; ok {
				s.LiveState = c.State
				s.LiveStatus = c.Status
			} else {
				s.LiveState = "not_found"
				s.LiveStatus = "Container not found"
			}
		}
		indexByID[s.ID] = len(services)
		services = append(services, s)
	}

	aclRows, err := h.pool.Query(r.Context(), `
		SELECT a.service_id::text, a.user_id::text, u.email, a.permission
		FROM service_acl a
		JOIN users u ON u.id = a.user_id
		ORDER BY u.email ASC
	`)
	if err == nil {
		defer aclRows.Close()
		for aclRows.Next() {
			var serviceID string
			var entry ACLEntry
			if err := aclRows.Scan(&serviceID, &entry.UserID, &entry.Email, &entry.Permission); err == nil {
				if idx, ok := indexByID[serviceID]; ok {
					services[idx].ACL = append(services[idx].ACL, entry)
				}
			}
		}
	}

	httpx.WriteJSON(w, http.StatusOK, map[string]any{
		"services":              services,
		"discovered_containers": containers,
	})
}

type createServiceRequest struct {
	Slug             string   `json:"slug"`
	Name             string   `json:"name"`
	Description      string   `json:"description"`
	Type             string   `json:"type"`
	AccessMode       string   `json:"access_mode"`
	InternalURL      string   `json:"internal_url"`
	PublicHostOrPath string   `json:"public_host_or_path"`
	ContainerName    string   `json:"container_name"`
	TechStack        []string `json:"tech_stack"`
	GithubURL        string   `json:"github_url"`
	ShowInPortfolio  *bool    `json:"show_in_portfolio"`
}

// HandleCreate registers a new project or hosted micro-app service.
func (h *Handler) HandleCreate(w http.ResponseWriter, r *http.Request) {
	actor, _ := auth.CurrentUser(r.Context())

	var req createServiceRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	name := strings.TrimSpace(req.Name)
	slug := strings.ToLower(strings.TrimSpace(req.Slug))
	if name == "" || slug == "" {
		httpx.WriteError(w, http.StatusBadRequest, "name and slug are required")
		return
	}
	if req.Type == "" {
		req.Type = "hosted_app"
	}
	if req.AccessMode == "" {
		req.AccessMode = "private"
	}

	stackJSON, _ := json.Marshal(req.TechStack)
	if len(req.TechStack) == 0 {
		stackJSON = []byte("[]")
	}

	showInPortfolio := req.Type == "showcase" || req.AccessMode == "public"
	if req.ShowInPortfolio != nil {
		showInPortfolio = *req.ShowInPortfolio
	}

	var id string
	err := h.pool.QueryRow(r.Context(), `
		INSERT INTO projects_services (
			slug, name, description, type, access_mode,
			internal_url, public_host_or_path, container_name, tech_stack, github_url, show_in_portfolio
		)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
		RETURNING id::text
	`, slug, name, req.Description, req.Type, req.AccessMode,
		req.InternalURL, req.PublicHostOrPath, strings.TrimPrefix(req.ContainerName, "/"),
		stackJSON, strings.TrimSpace(req.GithubURL), showInPortfolio,
	).Scan(&id)
	if err != nil {
		if strings.Contains(err.Error(), "duplicate key") {
			httpx.WriteError(w, http.StatusConflict, "service slug already exists")
			return
		}
		httpx.WriteError(w, http.StatusBadRequest, "failed to create service")
		return
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "SERVICE_CREATED",
		TargetType:  "service",
		TargetID:    id,
		IPAddress:   httpx.ClientIP(r),
		Metadata:    map[string]any{"slug": slug, "container": req.ContainerName},
	})

	httpx.WriteJSON(w, http.StatusCreated, map[string]string{"id": id, "slug": slug})
}

// HandleGet returns a single service with live Docker status and ACL entries.
func (h *Handler) HandleGet(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var s ServiceRecord
	var stackRaw []byte
	err := h.pool.QueryRow(r.Context(), `
		SELECT id::text, slug, name, description, type, access_mode,
		       internal_url, public_host_or_path, container_name, maintenance_mode,
		       tech_stack, github_url, show_in_portfolio, created_at, updated_at
		FROM projects_services
		WHERE id = $1
	`, id).Scan(
		&s.ID, &s.Slug, &s.Name, &s.Description, &s.Type, &s.AccessMode,
		&s.InternalURL, &s.PublicHostOrPath, &s.ContainerName, &s.MaintenanceMode,
		&stackRaw, &s.GithubURL, &s.ShowInPortfolio, &s.CreatedAt, &s.UpdatedAt,
	)
	if err != nil {
		httpx.WriteError(w, http.StatusNotFound, "service not found")
		return
	}
	_ = json.Unmarshal(stackRaw, &s.TechStack)
	if s.TechStack == nil {
		s.TechStack = []string{}
	}

	s.LiveState = "unlinked"
	s.LiveStatus = "No container linked"
	if s.ContainerName != "" && h.docker != nil {
		if list, err := h.docker.ListContainers(r.Context()); err == nil {
			s.LiveState = "not_found"
			s.LiveStatus = "Container not found"
			for _, c := range list {
				if c.Name == s.ContainerName {
					s.LiveState = c.State
					s.LiveStatus = c.Status
					break
				}
			}
		}
	}

	s.ACL = []ACLEntry{}
	aclRows, err := h.pool.Query(r.Context(), `
		SELECT a.user_id::text, u.email, a.permission
		FROM service_acl a
		JOIN users u ON u.id = a.user_id
		WHERE a.service_id = $1
		ORDER BY u.email ASC
	`, id)
	if err == nil {
		defer aclRows.Close()
		for aclRows.Next() {
			var entry ACLEntry
			if err := aclRows.Scan(&entry.UserID, &entry.Email, &entry.Permission); err == nil {
				s.ACL = append(s.ACL, entry)
			}
		}
	}

	httpx.WriteJSON(w, http.StatusOK, map[string]any{"service": s})
}

type updateServiceRequest struct {
	AccessMode      *string `json:"access_mode"`
	MaintenanceMode *bool   `json:"maintenance_mode"`
	ContainerName   *string `json:"container_name"`
	Description     *string `json:"description"`
	GithubURL       *string `json:"github_url"`
	ShowInPortfolio *bool   `json:"show_in_portfolio"`
}

// HandleUpdate updates service access policy, maintenance kill switch, or metadata.
func (h *Handler) HandleUpdate(w http.ResponseWriter, r *http.Request) {
	actor, _ := auth.CurrentUser(r.Context())
	id := r.PathValue("id")

	var req updateServiceRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	if req.AccessMode != nil {
		if _, err := h.pool.Exec(r.Context(), `
			UPDATE projects_services SET access_mode = $1, updated_at = NOW() WHERE id = $2
		`, *req.AccessMode, id); err != nil {
			httpx.WriteError(w, http.StatusBadRequest, "failed to update access_mode")
			return
		}
	}
	if req.MaintenanceMode != nil {
		if _, err := h.pool.Exec(r.Context(), `
			UPDATE projects_services SET maintenance_mode = $1, updated_at = NOW() WHERE id = $2
		`, *req.MaintenanceMode, id); err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, "failed to update maintenance_mode")
			return
		}
	}
	if req.ContainerName != nil {
		if _, err := h.pool.Exec(r.Context(), `
			UPDATE projects_services SET container_name = $1, updated_at = NOW() WHERE id = $2
		`, strings.TrimPrefix(*req.ContainerName, "/"), id); err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, "failed to update container_name")
			return
		}
	}
	if req.Description != nil {
		if _, err := h.pool.Exec(r.Context(), `
			UPDATE projects_services SET description = $1, updated_at = NOW() WHERE id = $2
		`, *req.Description, id); err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, "failed to update description")
			return
		}
	}
	if req.GithubURL != nil {
		if _, err := h.pool.Exec(r.Context(), `
			UPDATE projects_services SET github_url = $1, updated_at = NOW() WHERE id = $2
		`, strings.TrimSpace(*req.GithubURL), id); err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, "failed to update github_url")
			return
		}
	}
	if req.ShowInPortfolio != nil {
		if _, err := h.pool.Exec(r.Context(), `
			UPDATE projects_services SET show_in_portfolio = $1, updated_at = NOW() WHERE id = $2
		`, *req.ShowInPortfolio, id); err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, "failed to update show_in_portfolio")
			return
		}
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "SERVICE_UPDATED",
		TargetType:  "service",
		TargetID:    id,
		IPAddress:   httpx.ClientIP(r),
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "updated"})
}

// HandleDelete removes a service registration from PostgreSQL.
func (h *Handler) HandleDelete(w http.ResponseWriter, r *http.Request) {
	actor, _ := auth.CurrentUser(r.Context())
	id := r.PathValue("id")

	tag, err := h.pool.Exec(r.Context(), `DELETE FROM projects_services WHERE id = $1`, id)
	if err != nil || tag.RowsAffected() == 0 {
		httpx.WriteError(w, http.StatusNotFound, "service not found")
		return
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "SERVICE_DELETED",
		TargetType:  "service",
		TargetID:    id,
		IPAddress:   httpx.ClientIP(r),
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

type grantACLRequest struct {
	UserID     string `json:"user_id"`
	Permission string `json:"permission"`
}

// HandleGrantACL grants a specific user view/execute access to a service.
func (h *Handler) HandleGrantACL(w http.ResponseWriter, r *http.Request) {
	actor, _ := auth.CurrentUser(r.Context())
	serviceID := r.PathValue("id")

	var req grantACLRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.UserID == "" {
		httpx.WriteError(w, http.StatusBadRequest, "valid user_id is required")
		return
	}
	if req.Permission == "" {
		req.Permission = "execute"
	}

	_, err := h.pool.Exec(r.Context(), `
		INSERT INTO service_acl (service_id, user_id, permission)
		VALUES ($1, $2, $3)
		ON CONFLICT (service_id, user_id)
		DO UPDATE SET permission = EXCLUDED.permission
	`, serviceID, req.UserID, req.Permission)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "failed to grant service access")
		return
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "SERVICE_ACL_GRANTED",
		TargetType:  "service",
		TargetID:    serviceID,
		IPAddress:   httpx.ClientIP(r),
		Metadata:    map[string]any{"granted_user_id": req.UserID},
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "granted"})
}

// HandleRevokeACL removes a user's access from a service.
func (h *Handler) HandleRevokeACL(w http.ResponseWriter, r *http.Request) {
	actor, _ := auth.CurrentUser(r.Context())
	serviceID := r.PathValue("id")
	userID := r.PathValue("userId")

	_, _ = h.pool.Exec(r.Context(), `DELETE FROM service_acl WHERE service_id = $1 AND user_id = $2`, serviceID, userID)

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "SERVICE_ACL_REVOKED",
		TargetType:  "service",
		TargetID:    serviceID,
		IPAddress:   httpx.ClientIP(r),
		Metadata:    map[string]any{"revoked_user_id": userID},
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "revoked"})
}

// HandleContainerAction executes start, stop, or restart on the service's linked container.
func (h *Handler) HandleContainerAction(w http.ResponseWriter, r *http.Request) {
	if h.docker == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "docker proxy unavailable")
		return
	}

	actor, _ := auth.CurrentUser(r.Context())
	id := r.PathValue("id")
	action := r.PathValue("action")

	var containerName string
	if err := h.pool.QueryRow(r.Context(), `SELECT container_name FROM projects_services WHERE id = $1`, id).Scan(&containerName); err != nil {
		httpx.WriteError(w, http.StatusNotFound, "service not found")
		return
	}
	if containerName == "" {
		httpx.WriteError(w, http.StatusBadRequest, "no container linked to this service")
		return
	}

	if err := h.docker.Action(r.Context(), containerName, action); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "CONTAINER_ACTION",
		TargetType:  "service",
		TargetID:    id,
		IPAddress:   httpx.ClientIP(r),
		Metadata:    map[string]any{"container": containerName, "action": action},
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "ok", "action": action})
}

// HandleLogs returns recent log lines for the service's linked container.
func (h *Handler) HandleLogs(w http.ResponseWriter, r *http.Request) {
	if h.docker == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "docker proxy unavailable")
		return
	}

	id := r.PathValue("id")
	tail, _ := strconv.Atoi(r.URL.Query().Get("tail"))

	var containerName string
	if err := h.pool.QueryRow(r.Context(), `SELECT container_name FROM projects_services WHERE id = $1`, id).Scan(&containerName); err != nil {
		httpx.WriteError(w, http.StatusNotFound, "service not found")
		return
	}
	if containerName == "" {
		httpx.WriteError(w, http.StatusBadRequest, "no container linked to this service")
		return
	}

	lines, err := h.docker.Logs(r.Context(), containerName, tail)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	httpx.WriteJSON(w, http.StatusOK, map[string]any{"lines": lines})
}
