package backup

import (
	"bytes"
	"compress/gzip"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"path"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/alinekoeerad/personal-tech-hub/backend/internal/audit"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/auth"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/config"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/crypto"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/httpx"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/storage"
)

// RunRecord represents an executed backup entry.
type RunRecord struct {
	ID            string    `json:"id"`
	BackupType    string    `json:"backup_type"`
	Status        string    `json:"status"`
	S3Key         string    `json:"s3_key"`
	SizeBytes     int64     `json:"size_bytes"`
	ErrorMessage  string    `json:"error_message,omitempty"`
	OffsiteStatus string    `json:"offsite_status"`
	OffsiteError  string    `json:"offsite_error,omitempty"`
	CreatedAt     time.Time `json:"created_at"`
}

// AlertFunc delivers a critical operational alert (e.g., Telegram) on backup or off-site sync failure.
type AlertFunc func(ctx context.Context, title, detail string)

// Service manages automated and on-demand database logical backups stored in S3/Silo with optional off-site sync.
type Service struct {
	pool    *pgxpool.Pool
	storage *storage.Client
	cfg     config.Config
	alertFn AlertFunc
	logger  *slog.Logger
}

// NewService constructs a backup Service.
func NewService(pool *pgxpool.Pool, storage *storage.Client, cfg config.Config, alertFn AlertFunc, logger *slog.Logger) *Service {
	return &Service{
		pool:    pool,
		storage: storage,
		cfg:     cfg,
		alertFn: alertFn,
		logger:  logger,
	}
}

// ExecuteBackup exports core PostgreSQL metadata tables as gzipped JSON and uploads to S3/Silo.
func (s *Service) ExecuteBackup(ctx context.Context) (RunRecord, error) {
	if s.storage == nil {
		return RunRecord{}, fmt.Errorf("object storage unavailable")
	}

	tables := []string{
		"users", "files_metadata", "file_acl",
		"projects_services", "service_acl", "alert_rules", "system_settings",
	}
	snapshot := make(map[string][]map[string]any)

	for _, table := range tables {
		rows, err := s.pool.Query(ctx, fmt.Sprintf(`SELECT row_to_json(t) FROM %s t`, table))
		if err != nil {
			s.recordFailure(ctx, err.Error())
			return RunRecord{}, err
		}
		var list []map[string]any
		for rows.Next() {
			var raw []byte
			if err := rows.Scan(&raw); err == nil {
				var item map[string]any
				if json.Unmarshal(raw, &item) == nil {
					delete(item, "password_hash")
					delete(item, "totp_secret_enc")
					list = append(list, item)
				}
			}
		}
		rows.Close()
		snapshot[table] = list
	}

	var buf bytes.Buffer
	gz := gzip.NewWriter(&buf)
	if err := json.NewEncoder(gz).Encode(snapshot); err != nil {
		_ = gz.Close()
		s.recordFailure(ctx, err.Error())
		return RunRecord{}, err
	}
	if err := gz.Close(); err != nil {
		s.recordFailure(ctx, err.Error())
		return RunRecord{}, err
	}

	s3Key := fmt.Sprintf("backups/pth-backup-%s.json.gz", time.Now().UTC().Format("20060102-150405"))
	rawBytes := buf.Bytes()
	sizeBytes := int64(len(rawBytes))
	if err := s.storage.PutObject(ctx, s3Key, bytes.NewReader(rawBytes), sizeBytes, "application/gzip"); err != nil {
		s.recordFailure(ctx, err.Error())
		if s.alertFn != nil {
			s.alertFn(ctx, "Local Backup Failed", err.Error())
		}
		return RunRecord{}, err
	}

	offsiteStatus := "disabled"
	offsiteError := ""
	if s.cfg.OffsiteBackupEnabled {
		if syncErr := s.syncOffsiteEncrypted(ctx, s3Key, rawBytes); syncErr != nil {
			offsiteStatus = "failed"
			offsiteError = syncErr.Error()
			if s.logger != nil {
				s.logger.Error("offsite_backup_sync_failed", "error", syncErr)
			}
			if s.alertFn != nil {
				s.alertFn(ctx, "Off-Site Backup Sync Failed", syncErr.Error())
			}
		} else {
			offsiteStatus = "synced"
		}
	}

	var rec RunRecord
	err := s.pool.QueryRow(ctx, `
		INSERT INTO backup_runs (backup_type, status, s3_key, size_bytes, offsite_status, offsite_error)
		VALUES ('postgres', 'success', $1, $2, $3, $4)
		RETURNING id::text, backup_type, status, s3_key, size_bytes, offsite_status, offsite_error, created_at
	`, s3Key, sizeBytes, offsiteStatus, offsiteError).Scan(
		&rec.ID, &rec.BackupType, &rec.Status, &rec.S3Key, &rec.SizeBytes, &rec.OffsiteStatus, &rec.OffsiteError, &rec.CreatedAt,
	)
	return rec, err
}

func (s *Service) syncOffsiteEncrypted(ctx context.Context, localKey string, gzBytes []byte) error {
	offsiteClient, err := storage.NewOffsite(
		s.cfg.OffsiteBackupEndpoint,
		s.cfg.OffsiteBackupAccessKey,
		s.cfg.OffsiteBackupSecretKey,
		s.cfg.OffsiteBackupBucket,
		s.cfg.OffsiteBackupRegion,
		s.cfg.OffsiteBackupUseSSL,
	)
	if err != nil {
		return err
	}

	encrypted, err := crypto.EncryptBytesAESGCM(gzBytes, s.cfg.SecretsEncryptionKey)
	if err != nil {
		return fmt.Errorf("encrypt offsite backup: %w", err)
	}

	prefix := strings.Trim(s.cfg.OffsiteBackupPrefix, "/")
	if prefix == "" {
		prefix = "pth-backups"
	}
	remoteKey := fmt.Sprintf("%s/%s.enc", prefix, path.Base(localKey))
	return offsiteClient.PutObject(ctx, remoteKey, bytes.NewReader(encrypted), int64(len(encrypted)), "application/octet-stream")
}

func (s *Service) recordFailure(ctx context.Context, msg string) {
	_, _ = s.pool.Exec(ctx, `
		INSERT INTO backup_runs (backup_type, status, error_message)
		VALUES ('postgres', 'failed', $1)
	`, msg)
}

// StartDailyScheduler triggers a daily automated backup.
func (s *Service) StartDailyScheduler(ctx context.Context) {
	ticker := time.NewTicker(24 * time.Hour)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			if _, err := s.ExecuteBackup(ctx); err != nil && s.logger != nil {
				s.logger.Error("scheduled_backup_failed", "error", err)
			}
		}
	}
}

// HandleList lists recent backup runs.
func (s *Service) HandleList(w http.ResponseWriter, r *http.Request) {
	rows, err := s.pool.Query(r.Context(), `
		SELECT id::text, backup_type, status, s3_key, size_bytes, error_message, offsite_status, offsite_error, created_at
		FROM backup_runs
		ORDER BY created_at DESC
		LIMIT 30
	`)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to list backups")
		return
	}
	defer rows.Close()

	list := make([]RunRecord, 0)
	for rows.Next() {
		var rec RunRecord
		if err := rows.Scan(&rec.ID, &rec.BackupType, &rec.Status, &rec.S3Key, &rec.SizeBytes, &rec.ErrorMessage, &rec.OffsiteStatus, &rec.OffsiteError, &rec.CreatedAt); err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, "failed to read backup row")
			return
		}
		list = append(list, rec)
	}

	httpx.WriteJSON(w, http.StatusOK, map[string]any{"backups": list})
}

// HandleRun triggers an immediate backup.
func (s *Service) HandleRun(w http.ResponseWriter, r *http.Request) {
	actor, _ := auth.CurrentUser(r.Context())
	rec, err := s.ExecuteBackup(r.Context())
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}

	audit.Record(r.Context(), s.pool, s.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "BACKUP_CREATED",
		TargetType:  "backup",
		TargetID:    rec.ID,
		IPAddress:   httpx.ClientIP(r),
	})

	httpx.WriteJSON(w, http.StatusCreated, map[string]any{"backup": rec})
}

// HandleDownload streams a backup archive from S3/Silo to the Admin.
func (s *Service) HandleDownload(w http.ResponseWriter, r *http.Request) {
	if s.storage == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "object storage unavailable")
		return
	}
	id := r.PathValue("id")
	var s3Key string
	var sizeBytes int64
	if err := s.pool.QueryRow(r.Context(), `
		SELECT s3_key, size_bytes FROM backup_runs WHERE id = $1 AND status = 'success'
	`, id).Scan(&s3Key, &sizeBytes); err != nil {
		httpx.WriteError(w, http.StatusNotFound, "backup not found")
		return
	}

	obj, err := s.storage.GetObject(r.Context(), s3Key)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to open backup archive")
		return
	}
	defer func() { _ = obj.Close() }()

	w.Header().Set("Content-Type", "application/gzip")
	w.Header().Set("Content-Disposition", fmt.Sprintf("attachment; filename=%q", "pth-backup.json.gz"))
	w.Header().Set("Content-Length", fmt.Sprintf("%d", sizeBytes))
	w.WriteHeader(http.StatusOK)
	_, _ = io.Copy(w, obj)
}
