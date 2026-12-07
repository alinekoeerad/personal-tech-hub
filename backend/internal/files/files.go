package files

import (
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"path/filepath"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/alinekoeerad/personal-tech-hub/backend/internal/audit"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/auth"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/crypto"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/httpx"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/storage"
)

// ACLEntry represents a user granted access to a specific file.
type ACLEntry struct {
	UserID    string     `json:"user_id"`
	Email     string     `json:"email"`
	ExpiresAt *time.Time `json:"expires_at,omitempty"`
}

// FileRecord represents file metadata returned to admins and authorized users.
type FileRecord struct {
	ID          string     `json:"id"`
	DisplayName string     `json:"display_name"`
	FolderPath  string     `json:"folder_path"`
	SizeBytes   int64      `json:"size_bytes"`
	MimeType    string     `json:"mime_type"`
	CreatedAt   time.Time  `json:"created_at"`
	ACL         []ACLEntry `json:"acl,omitempty"`
}

// Handler serves Admin File Manager and isolated User Shared Files endpoints.
type Handler struct {
	pool    *pgxpool.Pool
	storage *storage.Client
	logger  *slog.Logger
}

// NewHandler constructs a files Handler.
func NewHandler(pool *pgxpool.Pool, storage *storage.Client, logger *slog.Logger) *Handler {
	return &Handler{pool: pool, storage: storage, logger: logger}
}

// HandleAdminList returns all uploaded files along with their granted ACL entries.
func (h *Handler) HandleAdminList(w http.ResponseWriter, r *http.Request) {
	rows, err := h.pool.Query(r.Context(), `
		SELECT id::text, display_name, folder_path, size_bytes, mime_type, created_at
		FROM files_metadata
		ORDER BY created_at DESC
	`)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to list files")
		return
	}
	defer rows.Close()

	files := make([]FileRecord, 0)
	indexByID := make(map[string]int)
	for rows.Next() {
		var f FileRecord
		if err := rows.Scan(&f.ID, &f.DisplayName, &f.FolderPath, &f.SizeBytes, &f.MimeType, &f.CreatedAt); err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, "failed to read file row")
			return
		}
		f.ACL = make([]ACLEntry, 0)
		indexByID[f.ID] = len(files)
		files = append(files, f)
	}

	aclRows, err := h.pool.Query(r.Context(), `
		SELECT a.file_id::text, a.user_id::text, u.email, a.expires_at
		FROM file_acl a
		JOIN users u ON u.id = a.user_id
		WHERE a.can_download = TRUE
		ORDER BY u.email ASC
	`)
	if err == nil {
		defer aclRows.Close()
		for aclRows.Next() {
			var fileID string
			var entry ACLEntry
			if err := aclRows.Scan(&fileID, &entry.UserID, &entry.Email, &entry.ExpiresAt); err == nil {
				if idx, ok := indexByID[fileID]; ok {
					files[idx].ACL = append(files[idx].ACL, entry)
				}
			}
		}
	}

	httpx.WriteJSON(w, http.StatusOK, map[string]any{"files": files})
}

// HandleAdminUpload uploads a file exclusively by Admin to S3-compatible storage.
func (h *Handler) HandleAdminUpload(w http.ResponseWriter, r *http.Request) {
	if h.storage == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "object storage unavailable")
		return
	}

	actor, _ := auth.CurrentUser(r.Context())

	// Cap in-memory multipart buffer at 32MB; larger files spill to temp disk safely.
	if err := r.ParseMultipartForm(32 << 20); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid multipart upload")
		return
	}

	file, header, err := r.FormFile("file")
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "file field is required")
		return
	}
	defer func() { _ = file.Close() }()

	displayName := filepath.Base(header.Filename)
	if displayName == "" || displayName == "." {
		httpx.WriteError(w, http.StatusBadRequest, "invalid filename")
		return
	}

	folderPath := normalizeFolderPath(r.FormValue("folder_path"))
	mimeType := header.Header.Get("Content-Type")
	if mimeType == "" {
		mimeType = "application/octet-stream"
	}

	tok, err := crypto.GenerateToken(12)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to generate storage key")
		return
	}
	s3Key := fmt.Sprintf("uploads/%s/%s-%s", time.Now().UTC().Format("2006/01"), tok, displayName)

	if err := h.storage.PutObject(r.Context(), s3Key, file, header.Size, mimeType); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to upload file to storage")
		return
	}

	var rec FileRecord
	err = h.pool.QueryRow(r.Context(), `
		INSERT INTO files_metadata (s3_key, display_name, folder_path, size_bytes, mime_type, uploaded_by)
		VALUES ($1, $2, $3, $4, $5, $6)
		RETURNING id::text, display_name, folder_path, size_bytes, mime_type, created_at
	`, s3Key, displayName, folderPath, header.Size, mimeType, actor.ID).Scan(
		&rec.ID, &rec.DisplayName, &rec.FolderPath, &rec.SizeBytes, &rec.MimeType, &rec.CreatedAt,
	)
	if err != nil {
		_ = h.storage.DeleteObject(r.Context(), s3Key)
		httpx.WriteError(w, http.StatusInternalServerError, "failed to save file metadata")
		return
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "FILE_UPLOADED",
		TargetType:  "file",
		TargetID:    rec.ID,
		IPAddress:   httpx.ClientIP(r),
		Metadata:    map[string]any{"name": rec.DisplayName, "size": rec.SizeBytes},
	})

	httpx.WriteJSON(w, http.StatusCreated, map[string]any{"file": rec})
}

// HandleAdminDelete removes a file from S3 storage and PostgreSQL metadata.
func (h *Handler) HandleAdminDelete(w http.ResponseWriter, r *http.Request) {
	if h.storage == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "object storage unavailable")
		return
	}

	actor, _ := auth.CurrentUser(r.Context())
	fileID := r.PathValue("id")
	if fileID == "" {
		httpx.WriteError(w, http.StatusBadRequest, "file id is required")
		return
	}

	var s3Key, displayName string
	err := h.pool.QueryRow(r.Context(), `
		DELETE FROM files_metadata WHERE id = $1 RETURNING s3_key, display_name
	`, fileID).Scan(&s3Key, &displayName)
	if err != nil {
		httpx.WriteError(w, http.StatusNotFound, "file not found")
		return
	}

	_ = h.storage.DeleteObject(r.Context(), s3Key)

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "FILE_DELETED",
		TargetType:  "file",
		TargetID:    fileID,
		IPAddress:   httpx.ClientIP(r),
		Metadata:    map[string]any{"name": displayName},
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

type grantACLRequest struct {
	UserID    string     `json:"user_id"`
	ExpiresAt *time.Time `json:"expires_at"`
}

// HandleAdminGrantACL grants download access for a single file to a specific user.
func (h *Handler) HandleAdminGrantACL(w http.ResponseWriter, r *http.Request) {
	actor, _ := auth.CurrentUser(r.Context())
	fileID := r.PathValue("id")

	var req grantACLRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.UserID == "" {
		httpx.WriteError(w, http.StatusBadRequest, "valid user_id is required")
		return
	}

	_, err := h.pool.Exec(r.Context(), `
		INSERT INTO file_acl (file_id, user_id, can_download, expires_at)
		VALUES ($1, $2, TRUE, $3)
		ON CONFLICT (file_id, user_id)
		DO UPDATE SET can_download = TRUE, expires_at = EXCLUDED.expires_at
	`, fileID, req.UserID, req.ExpiresAt)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "failed to grant file access")
		return
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "FILE_ACL_GRANTED",
		TargetType:  "file",
		TargetID:    fileID,
		IPAddress:   httpx.ClientIP(r),
		Metadata:    map[string]any{"granted_user_id": req.UserID},
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "granted"})
}

// HandleAdminRevokeACL revokes a user's access to a specific file.
func (h *Handler) HandleAdminRevokeACL(w http.ResponseWriter, r *http.Request) {
	actor, _ := auth.CurrentUser(r.Context())
	fileID := r.PathValue("id")
	userID := r.PathValue("userId")

	if _, err := h.pool.Exec(r.Context(), `
		DELETE FROM file_acl WHERE file_id = $1 AND user_id = $2
	`, fileID, userID); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to revoke access")
		return
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "FILE_ACL_REVOKED",
		TargetType:  "file",
		TargetID:    fileID,
		IPAddress:   httpx.ClientIP(r),
		Metadata:    map[string]any{"revoked_user_id": userID},
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "revoked"})
}

// HandleUserList returns ONLY the files explicitly shared with the authenticated user.
func (h *Handler) HandleUserList(w http.ResponseWriter, r *http.Request) {
	u, ok := auth.CurrentUser(r.Context())
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "authentication required")
		return
	}

	rows, err := h.pool.Query(r.Context(), `
		SELECT f.id::text, f.display_name, f.size_bytes, f.mime_type, f.created_at
		FROM files_metadata f
		JOIN file_acl a ON a.file_id = f.id
		WHERE a.user_id = $1
		  AND a.can_download = TRUE
		  AND (a.expires_at IS NULL OR a.expires_at > NOW())
		ORDER BY f.created_at DESC
	`, u.ID)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to list shared files")
		return
	}
	defer rows.Close()

	files := make([]FileRecord, 0)
	for rows.Next() {
		var f FileRecord
		if err := rows.Scan(&f.ID, &f.DisplayName, &f.SizeBytes, &f.MimeType, &f.CreatedAt); err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, "failed to read shared file")
			return
		}
		files = append(files, f)
	}

	httpx.WriteJSON(w, http.StatusOK, map[string]any{"files": files})
}

// HandleDownload streams a file directly from S3 after verifying Admin role or valid file_acl.
func (h *Handler) HandleDownload(w http.ResponseWriter, r *http.Request) {
	if h.storage == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "object storage unavailable")
		return
	}

	u, ok := auth.CurrentUser(r.Context())
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "authentication required")
		return
	}

	fileID := r.PathValue("id")
	if fileID == "" {
		httpx.WriteError(w, http.StatusBadRequest, "file id is required")
		return
	}

	var s3Key, displayName, mimeType string
	var sizeBytes int64

	if u.Role == "admin" && u.TOTPEnabled {
		err := h.pool.QueryRow(r.Context(), `
			SELECT s3_key, display_name, mime_type, size_bytes FROM files_metadata WHERE id = $1
		`, fileID).Scan(&s3Key, &displayName, &mimeType, &sizeBytes)
		if err != nil {
			httpx.WriteError(w, http.StatusNotFound, "file not found")
			return
		}
	} else {
		err := h.pool.QueryRow(r.Context(), `
			SELECT f.s3_key, f.display_name, f.mime_type, f.size_bytes
			FROM files_metadata f
			JOIN file_acl a ON a.file_id = f.id
			WHERE f.id = $1
			  AND a.user_id = $2
			  AND a.can_download = TRUE
			  AND (a.expires_at IS NULL OR a.expires_at > NOW())
		`, fileID, u.ID).Scan(&s3Key, &displayName, &mimeType, &sizeBytes)
		if err != nil {
			httpx.WriteError(w, http.StatusForbidden, "access denied")
			return
		}
	}

	obj, err := h.storage.GetObject(r.Context(), s3Key)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to open file stream")
		return
	}
	defer func() { _ = obj.Close() }()

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &u.ID,
		ActorType:   u.Role,
		Action:      "FILE_DOWNLOADED",
		TargetType:  "file",
		TargetID:    fileID,
		IPAddress:   httpx.ClientIP(r),
		Metadata:    map[string]any{"name": displayName},
	})

	w.Header().Set("Content-Type", mimeType)
	w.Header().Set("Content-Disposition", fmt.Sprintf("attachment; filename=%q", displayName))
	w.Header().Set("Content-Length", fmt.Sprintf("%d", sizeBytes))
	w.WriteHeader(http.StatusOK)
	_, _ = io.Copy(w, obj)
}

func normalizeFolderPath(raw string) string {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return "/"
	}
	if !strings.HasPrefix(trimmed, "/") {
		trimmed = "/" + trimmed
	}
	return trimmed
}
