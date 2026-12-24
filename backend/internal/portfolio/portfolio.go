package portfolio

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"path/filepath"
	"regexp"
	"strconv"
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

// Profile represents the public portfolio owner profile.
type Profile struct {
	FullName     string            `json:"full_name"`
	Headline     string            `json:"headline"`
	HeroTitle    string            `json:"hero_title"`
	BioMarkdown  string            `json:"bio_markdown"`
	BioDirection string            `json:"bio_direction"`
	HasAvatar    bool              `json:"has_avatar"`
	HasLogo      bool              `json:"has_logo"`
	HasResume    bool              `json:"has_resume"`
	HasResumeFA  bool              `json:"has_resume_fa"`
	SocialLinks  map[string]string `json:"social_links"`
	ThemeColors  map[string]string `json:"theme_colors"`
}

// Entry represents an experience, education, skill, or achievement item.
type Entry struct {
	ID            string `json:"id"`
	EntryType     string `json:"entry_type"`
	Title         string `json:"title"`
	Subtitle      string `json:"subtitle"`
	Description   string `json:"description"`
	TextDirection string `json:"text_direction"`
	SortOrder     int    `json:"sort_order"`
	HasImage      bool   `json:"has_image"`
	ImageCaption  string `json:"image_caption"`
}

// MediaItem represents an uploaded screenshot or demo video for a showcase project.
type MediaItem struct {
	ID        string `json:"id"`
	ServiceID string `json:"service_id"`
	MediaType string `json:"media_type"`
	Caption   string `json:"caption"`
	SortOrder int    `json:"sort_order"`
}

// PublicProject represents a public Stealth Showcase project (zero internal/demo hints).
type PublicProject struct {
	ID                 string      `json:"id"`
	Slug               string      `json:"slug"`
	Name               string      `json:"name"`
	Description        string      `json:"description"`
	ContentMarkdown    string      `json:"content_markdown,omitempty"`
	ContentSource      string      `json:"content_source,omitempty"`
	GithubSyncedAt     *time.Time  `json:"github_synced_at,omitempty"`
	ShowInPortfolio    bool        `json:"show_in_portfolio,omitempty"`
	TechStack          []string    `json:"tech_stack"`
	GithubURL          string      `json:"github_url"`
	LiveURL            string      `json:"live_url"`
	LiveURLLabel       string      `json:"live_url_label"`
	AllowAccessRequest bool        `json:"allow_access_request"`
	AccessRequestLabel string      `json:"access_request_label"`
	IsFeatured         bool        `json:"is_featured"`
	TextDirection      string      `json:"text_direction"`
	Media              []MediaItem `json:"media"`
}

func normalizeDirection(dir string) string {
	if strings.EqualFold(strings.TrimSpace(dir), "rtl") {
		return "rtl"
	}
	return "ltr"
}

// Notifier delivers push notifications (e.g. Telegram) for visitor access requests.
type Notifier interface {
	SendAccessRequest(ctx context.Context, projectName, requesterName, contact, message string) error
}

// Handler serves Public Stealth Portfolio & Admin Content CMS endpoints.
type Handler struct {
	pool          *pgxpool.Pool
	storage       *storage.Client
	cfg           config.Config
	logger        *slog.Logger
	githubAPIBase string
	notifier      Notifier
}

// SetNotifier attaches an optional notification sink (such as the Telegram bot).
func (h *Handler) SetNotifier(n Notifier) {
	h.notifier = n
}

// NewHandler constructs a portfolio Handler.
func NewHandler(pool *pgxpool.Pool, storage *storage.Client, cfg config.Config, logger *slog.Logger) *Handler {
	return &Handler{
		pool:          pool,
		storage:       storage,
		cfg:           cfg,
		logger:        logger,
		githubAPIBase: "https://api.github.com",
	}
}

var hexColorPattern = regexp.MustCompile(`^#[0-9a-fA-F]{6}$`)

var allowedThemeKeys = map[string]bool{
	"accent":  true,
	"info":    true,
	"canvas":  true,
	"surface": true,
	"border":  true,
}

func sanitizeThemeColors(in map[string]string) map[string]string {
	out := make(map[string]string)
	for k, v := range in {
		if !allowedThemeKeys[k] {
			continue
		}
		trimmed := strings.TrimSpace(v)
		if hexColorPattern.MatchString(trimmed) {
			out[k] = strings.ToUpper(trimmed)
		}
	}
	return out
}

// HandlePublicPortfolio returns public profile, entries, and showcase projects (Stealth Showcase).
func (h *Handler) HandlePublicPortfolio(w http.ResponseWriter, r *http.Request) {
	var prof Profile
	var avatarKey, logoKey, resumeKey, resumeFAKey string
	var socialRaw, themeRaw []byte

	err := h.pool.QueryRow(r.Context(), `
		SELECT full_name, headline, hero_title, bio_markdown, bio_direction, avatar_s3_key, logo_s3_key, resume_pdf_s3_key, resume_fa_pdf_s3_key, social_links, theme_colors
		FROM portfolio_profile
		LIMIT 1
	`).Scan(&prof.FullName, &prof.Headline, &prof.HeroTitle, &prof.BioMarkdown, &prof.BioDirection, &avatarKey, &logoKey, &resumeKey, &resumeFAKey, &socialRaw, &themeRaw)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to load portfolio profile")
		return
	}
	prof.BioDirection = normalizeDirection(prof.BioDirection)
	prof.HasAvatar = avatarKey != ""
	prof.HasLogo = logoKey != ""
	prof.HasResume = resumeKey != ""
	prof.HasResumeFA = resumeFAKey != ""
	_ = json.Unmarshal(socialRaw, &prof.SocialLinks)
	if prof.SocialLinks == nil {
		prof.SocialLinks = map[string]string{}
	}
	var rawTheme map[string]string
	_ = json.Unmarshal(themeRaw, &rawTheme)
	prof.ThemeColors = sanitizeThemeColors(rawTheme)

	entries := make([]Entry, 0)
	eRows, err := h.pool.Query(r.Context(), `
		SELECT id::text, entry_type, title, subtitle, description, text_direction, sort_order, image_s3_key, image_caption
		FROM portfolio_entries
		ORDER BY entry_type ASC, sort_order ASC, updated_at DESC
	`)
	if err == nil {
		defer eRows.Close()
		for eRows.Next() {
			var e Entry
			var imageKey string
			if eRows.Scan(&e.ID, &e.EntryType, &e.Title, &e.Subtitle, &e.Description, &e.TextDirection, &e.SortOrder, &imageKey, &e.ImageCaption) == nil {
				e.TextDirection = normalizeDirection(e.TextDirection)
				e.HasImage = imageKey != ""
				entries = append(entries, e)
			}
		}
	}
	sortEntries(entries)

	projects := make([]PublicProject, 0)
	projIndex := make(map[string]int)
	pRows, err := h.pool.Query(r.Context(), `
		SELECT id::text, slug, name, description, tech_stack, github_url,
		       live_url, live_url_label, allow_access_request, access_request_label, is_featured, text_direction
		FROM projects_services
		WHERE (show_in_portfolio = TRUE OR access_mode = 'public') AND maintenance_mode = FALSE
		ORDER BY created_at DESC
	`)
	if err == nil {
		defer pRows.Close()
		for pRows.Next() {
			var p PublicProject
			var stackRaw []byte
			if pRows.Scan(
				&p.ID, &p.Slug, &p.Name, &p.Description, &stackRaw, &p.GithubURL,
				&p.LiveURL, &p.LiveURLLabel, &p.AllowAccessRequest, &p.AccessRequestLabel, &p.IsFeatured, &p.TextDirection,
			) == nil {
				p.TextDirection = normalizeDirection(p.TextDirection)
				_ = json.Unmarshal(stackRaw, &p.TechStack)
				if p.TechStack == nil {
					p.TechStack = []string{}
				}
				p.Media = []MediaItem{}
				projIndex[p.ID] = len(projects)
				projects = append(projects, p)
			}
		}
	}

	mRows, err := h.pool.Query(r.Context(), `
		SELECT id::text, service_id::text, media_type, caption, sort_order
		FROM project_media
		ORDER BY sort_order ASC, created_at ASC
	`)
	if err == nil {
		defer mRows.Close()
		for mRows.Next() {
			var m MediaItem
			if mRows.Scan(&m.ID, &m.ServiceID, &m.MediaType, &m.Caption, &m.SortOrder) == nil {
				if idx, ok := projIndex[m.ServiceID]; ok {
					projects[idx].Media = append(projects[idx].Media, m)
				}
			}
		}
	}

	garagePosts := make([]GaragePost, 0)
	gRows, err := h.pool.Query(r.Context(), `
		SELECT id::text, slug, title, summary, language, tags, github_url, live_url,
		       cover_s3_key, is_published, is_pinned, view_count, published_at, created_at, updated_at
		FROM garage_posts
		WHERE is_published = TRUE
		ORDER BY is_pinned DESC, view_count DESC, COALESCE(published_at, created_at) DESC
		LIMIT 3
	`)
	if err == nil {
		defer gRows.Close()
		for gRows.Next() {
			var gp GaragePost
			var tagsRaw []byte
			var coverKey string
			if gRows.Scan(
				&gp.ID, &gp.Slug, &gp.Title, &gp.Summary, &gp.Language, &tagsRaw,
				&gp.GithubURL, &gp.LiveURL, &coverKey,
				&gp.IsPublished, &gp.IsPinned, &gp.ViewCount, &gp.PublishedAt, &gp.CreatedAt, &gp.UpdatedAt,
			) == nil {
				gp.HasCover = coverKey != ""
				_ = json.Unmarshal(tagsRaw, &gp.Tags)
				if gp.Tags == nil {
					gp.Tags = []string{}
				}
				garagePosts = append(garagePosts, gp)
			}
		}
	}

	httpx.WriteJSON(w, http.StatusOK, map[string]any{
		"profile":      prof,
		"entries":      entries,
		"projects":     projects,
		"garage_posts": garagePosts,
	})
}

// HandlePublicResume streams the uploaded Resume PDF from S3/Silo (?lang=en|fa).
func (h *Handler) HandlePublicResume(w http.ResponseWriter, r *http.Request) {
	if h.storage == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "object storage unavailable")
		return
	}
	lang := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("lang")))
	query := `SELECT resume_pdf_s3_key FROM portfolio_profile LIMIT 1`
	filename := "resume-en.pdf"
	if lang == "fa" {
		query = `SELECT resume_fa_pdf_s3_key FROM portfolio_profile LIMIT 1`
		filename = "resume-fa.pdf"
	}

	var key string
	if err := h.pool.QueryRow(r.Context(), query).Scan(&key); err != nil || key == "" {
		httpx.WriteError(w, http.StatusNotFound, "resume not uploaded yet")
		return
	}
	obj, err := h.storage.GetObject(r.Context(), key)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to open resume")
		return
	}
	defer func() { _ = obj.Close() }()

	w.Header().Set("Content-Type", "application/pdf")
	w.Header().Set("Content-Disposition", fmt.Sprintf(`inline; filename="%s"`, filename))
	_, _ = io.Copy(w, obj)
}

func inferMediaMime(filenameOrKey, storedMime string) string {
	m := strings.TrimSpace(storedMime)
	if m != "" && m != "application/octet-stream" {
		return m
	}
	switch strings.ToLower(filepath.Ext(filenameOrKey)) {
	case ".mp4", ".m4v", ".mov":
		return "video/mp4"
	case ".webm":
		return "video/webm"
	case ".ogg", ".ogv":
		return "video/ogg"
	case ".png":
		return "image/png"
	case ".jpg", ".jpeg":
		return "image/jpeg"
	case ".webp":
		return "image/webp"
	case ".gif":
		return "image/gif"
	case ".svg":
		return "image/svg+xml"
	default:
		if m != "" {
			return m
		}
		return "application/octet-stream"
	}
}

// HandlePublicMedia streams a project's image or demo video from S3/Silo with HTTP Range support.
func (h *Handler) HandlePublicMedia(w http.ResponseWriter, r *http.Request) {
	if h.storage == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "object storage unavailable")
		return
	}
	id := r.PathValue("id")
	var s3Key, mimeType string
	err := h.pool.QueryRow(r.Context(), `
		SELECT m.s3_key, m.mime_type
		FROM project_media m
		JOIN projects_services p ON p.id = m.service_id
		WHERE m.id = $1 AND (p.show_in_portfolio = TRUE OR p.access_mode = 'public') AND p.maintenance_mode = FALSE
	`, id).Scan(&s3Key, &mimeType)
	if err != nil {
		httpx.WriteError(w, http.StatusNotFound, "media not found")
		return
	}
	obj, modTime, err := h.storage.GetSeekableObject(r.Context(), s3Key)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to open media")
		return
	}
	defer func() { _ = obj.Close() }()

	w.Header().Set("Content-Type", inferMediaMime(s3Key, mimeType))
	w.Header().Set("Cache-Control", "public, max-age=300")
	http.ServeContent(w, r, filepath.Base(s3Key), modTime, obj)
}

// HandleUpdateProfile updates the public portfolio profile.
func (h *Handler) HandleUpdateProfile(w http.ResponseWriter, r *http.Request) {
	actor, _ := auth.CurrentUser(r.Context())
	var req Profile
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	socialJSON, _ := json.Marshal(req.SocialLinks)
	if len(req.SocialLinks) == 0 {
		socialJSON = []byte("{}")
	}

	if _, err := h.pool.Exec(r.Context(), `
		UPDATE portfolio_profile
		SET full_name = $1, headline = $2, hero_title = $3, bio_markdown = $4, bio_direction = $5, social_links = $6, updated_at = NOW()
	`, strings.TrimSpace(req.FullName), strings.TrimSpace(req.Headline), strings.TrimSpace(req.HeroTitle), req.BioMarkdown, normalizeDirection(req.BioDirection), socialJSON); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to update profile")
		return
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "PORTFOLIO_PROFILE_UPDATED",
		IPAddress:   httpx.ClientIP(r),
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "updated"})
}

// HandlePublicTheme returns the active theme color overrides.
func (h *Handler) HandlePublicTheme(w http.ResponseWriter, r *http.Request) {
	var raw []byte
	if err := h.pool.QueryRow(r.Context(), `SELECT theme_colors FROM portfolio_profile LIMIT 1`).Scan(&raw); err != nil {
		httpx.WriteJSON(w, http.StatusOK, map[string]any{"theme_colors": map[string]string{}})
		return
	}
	var parsed map[string]string
	_ = json.Unmarshal(raw, &parsed)
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"theme_colors": sanitizeThemeColors(parsed)})
}

type updateThemeRequest struct {
	ThemeColors map[string]string `json:"theme_colors"`
}

// HandleAdminUpdateTheme saves custom hex theme colors in portfolio_profile.
func (h *Handler) HandleAdminUpdateTheme(w http.ResponseWriter, r *http.Request) {
	actor, _ := auth.CurrentUser(r.Context())
	var req updateThemeRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	clean := sanitizeThemeColors(req.ThemeColors)
	themeJSON, _ := json.Marshal(clean)

	if _, err := h.pool.Exec(r.Context(), `
		UPDATE portfolio_profile
		SET theme_colors = $1, updated_at = NOW()
	`, themeJSON); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to update theme colors")
		return
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "PORTFOLIO_THEME_UPDATED",
		IPAddress:   httpx.ClientIP(r),
		Metadata:    map[string]any{"theme_colors": clean},
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]any{
		"status":       "updated",
		"theme_colors": clean,
	})
}

// HandlePublicAvatar streams the uploaded profile avatar from S3/Silo.
func (h *Handler) HandlePublicAvatar(w http.ResponseWriter, r *http.Request) {
	if h.storage == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "object storage unavailable")
		return
	}
	var key, mimeType string
	if err := h.pool.QueryRow(r.Context(), `SELECT avatar_s3_key, avatar_mime_type FROM portfolio_profile LIMIT 1`).Scan(&key, &mimeType); err != nil || key == "" {
		httpx.WriteError(w, http.StatusNotFound, "avatar not uploaded yet")
		return
	}
	obj, err := h.storage.GetObject(r.Context(), key)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to open avatar")
		return
	}
	defer func() { _ = obj.Close() }()

	if mimeType == "" {
		mimeType = "image/jpeg"
	}
	w.Header().Set("Content-Type", mimeType)
	w.Header().Set("Cache-Control", "public, max-age=300")
	_, _ = io.Copy(w, obj)
}

// HandleUploadAvatar uploads or replaces the public profile avatar in S3/Silo.
func (h *Handler) HandleUploadAvatar(w http.ResponseWriter, r *http.Request) {
	if h.storage == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "object storage unavailable")
		return
	}
	actor, _ := auth.CurrentUser(r.Context())
	if err := r.ParseMultipartForm(10 << 20); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid upload")
		return
	}
	file, header, err := r.FormFile("file")
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "file is required")
		return
	}
	defer func() { _ = file.Close() }()

	mimeType := header.Header.Get("Content-Type")
	if !strings.HasPrefix(mimeType, "image/") {
		httpx.WriteError(w, http.StatusBadRequest, "only image files are allowed")
		return
	}

	var prevKey string
	_ = h.pool.QueryRow(r.Context(), `SELECT avatar_s3_key FROM portfolio_profile LIMIT 1`).Scan(&prevKey)

	s3Key := fmt.Sprintf("portfolio/avatar-%d-%s", time.Now().UTC().Unix(), filepath.Base(header.Filename))
	if err := h.storage.PutObject(r.Context(), s3Key, file, header.Size, mimeType); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to upload avatar")
		return
	}

	if _, err := h.pool.Exec(r.Context(), `UPDATE portfolio_profile SET avatar_s3_key = $1, avatar_mime_type = $2, updated_at = NOW()`, s3Key, mimeType); err != nil {
		_ = h.storage.DeleteObject(r.Context(), s3Key)
		httpx.WriteError(w, http.StatusInternalServerError, "failed to save avatar key")
		return
	}

	if prevKey != "" && prevKey != s3Key {
		_ = h.storage.DeleteObject(r.Context(), prevKey)
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "PORTFOLIO_AVATAR_UPDATED",
		IPAddress:   httpx.ClientIP(r),
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "uploaded"})
}

// HandleDeleteAvatar clears the profile avatar and removes it from S3/Silo.
func (h *Handler) HandleDeleteAvatar(w http.ResponseWriter, r *http.Request) {
	actor, _ := auth.CurrentUser(r.Context())
	var prevKey string
	_ = h.pool.QueryRow(r.Context(), `SELECT avatar_s3_key FROM portfolio_profile LIMIT 1`).Scan(&prevKey)

	if _, err := h.pool.Exec(r.Context(), `UPDATE portfolio_profile SET avatar_s3_key = '', avatar_mime_type = '', updated_at = NOW()`); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to clear avatar")
		return
	}
	if prevKey != "" && h.storage != nil {
		_ = h.storage.DeleteObject(r.Context(), prevKey)
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "PORTFOLIO_AVATAR_DELETED",
		IPAddress:   httpx.ClientIP(r),
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

// HandlePublicLogo streams the custom brand logo from S3/Silo when uploaded.
func (h *Handler) HandlePublicLogo(w http.ResponseWriter, r *http.Request) {
	if h.storage == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "object storage unavailable")
		return
	}
	var key, mimeType string
	if err := h.pool.QueryRow(r.Context(), `SELECT logo_s3_key, logo_mime_type FROM portfolio_profile LIMIT 1`).Scan(&key, &mimeType); err != nil || key == "" {
		httpx.WriteError(w, http.StatusNotFound, "custom logo not uploaded")
		return
	}
	obj, err := h.storage.GetObject(r.Context(), key)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to open logo")
		return
	}
	defer func() { _ = obj.Close() }()

	if mimeType == "" {
		mimeType = "image/png"
	}
	w.Header().Set("Content-Type", mimeType)
	w.Header().Set("Cache-Control", "public, max-age=60")
	_, _ = io.Copy(w, obj)
}

// HandleUploadLogo uploads or replaces the custom brand logo in S3/Silo.
func (h *Handler) HandleUploadLogo(w http.ResponseWriter, r *http.Request) {
	if h.storage == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "object storage unavailable")
		return
	}
	actor, _ := auth.CurrentUser(r.Context())
	if err := r.ParseMultipartForm(10 << 20); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid upload")
		return
	}
	file, header, err := r.FormFile("file")
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "file is required")
		return
	}
	defer func() { _ = file.Close() }()

	mimeType := header.Header.Get("Content-Type")
	if !strings.HasPrefix(mimeType, "image/") {
		httpx.WriteError(w, http.StatusBadRequest, "only image files are allowed")
		return
	}

	var prevKey string
	_ = h.pool.QueryRow(r.Context(), `SELECT logo_s3_key FROM portfolio_profile LIMIT 1`).Scan(&prevKey)

	s3Key := fmt.Sprintf("portfolio/logo-%d-%s", time.Now().UTC().Unix(), filepath.Base(header.Filename))
	if err := h.storage.PutObject(r.Context(), s3Key, file, header.Size, mimeType); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to upload logo")
		return
	}

	if _, err := h.pool.Exec(r.Context(), `UPDATE portfolio_profile SET logo_s3_key = $1, logo_mime_type = $2, updated_at = NOW()`, s3Key, mimeType); err != nil {
		_ = h.storage.DeleteObject(r.Context(), s3Key)
		httpx.WriteError(w, http.StatusInternalServerError, "failed to save logo key")
		return
	}

	if prevKey != "" && prevKey != s3Key {
		_ = h.storage.DeleteObject(r.Context(), prevKey)
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "PORTFOLIO_LOGO_UPDATED",
		IPAddress:   httpx.ClientIP(r),
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "uploaded"})
}

// HandleDeleteLogo clears the custom brand logo so the built-in default logo is used.
func (h *Handler) HandleDeleteLogo(w http.ResponseWriter, r *http.Request) {
	actor, _ := auth.CurrentUser(r.Context())
	var prevKey string
	_ = h.pool.QueryRow(r.Context(), `SELECT logo_s3_key FROM portfolio_profile LIMIT 1`).Scan(&prevKey)

	if _, err := h.pool.Exec(r.Context(), `UPDATE portfolio_profile SET logo_s3_key = '', logo_mime_type = '', updated_at = NOW()`); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to clear logo")
		return
	}
	if prevKey != "" && h.storage != nil {
		_ = h.storage.DeleteObject(r.Context(), prevKey)
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "PORTFOLIO_LOGO_DELETED",
		IPAddress:   httpx.ClientIP(r),
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

// HandleUploadResume uploads or replaces the public Resume PDF in S3/Silo.
func (h *Handler) HandleUploadResume(w http.ResponseWriter, r *http.Request) {
	if h.storage == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "object storage unavailable")
		return
	}
	actor, _ := auth.CurrentUser(r.Context())
	if err := r.ParseMultipartForm(16 << 20); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid upload")
		return
	}
	file, header, err := r.FormFile("file")
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "file is required")
		return
	}
	defer func() { _ = file.Close() }()

	lang := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("lang")))
	isFa := lang == "fa"
	s3Key := fmt.Sprintf("portfolio/resume-en-%d.pdf", time.Now().UTC().Unix())
	updateSQL := `UPDATE portfolio_profile SET resume_pdf_s3_key = $1, updated_at = NOW()`
	if isFa {
		s3Key = fmt.Sprintf("portfolio/resume-fa-%d.pdf", time.Now().UTC().Unix())
		updateSQL = `UPDATE portfolio_profile SET resume_fa_pdf_s3_key = $1, updated_at = NOW()`
	}
	if err := h.storage.PutObject(r.Context(), s3Key, file, header.Size, "application/pdf"); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to upload resume")
		return
	}

	if _, err := h.pool.Exec(r.Context(), updateSQL, s3Key); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to save resume key")
		return
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "PORTFOLIO_RESUME_UPLOADED",
		IPAddress:   httpx.ClientIP(r),
		Metadata:    map[string]any{"lang": map[bool]string{true: "fa", false: "en"}[isFa]},
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]string{
		"status": "uploaded",
		"lang":   map[bool]string{true: "fa", false: "en"}[isFa],
	})
}

// HandleAdminGetResumeDraft returns the saved JSON resume draft from portfolio_profile.
func (h *Handler) HandleAdminGetResumeDraft(w http.ResponseWriter, r *http.Request) {
	var raw []byte
	if err := h.pool.QueryRow(r.Context(), `SELECT resume_data FROM portfolio_profile LIMIT 1`).Scan(&raw); err != nil {
		httpx.WriteJSON(w, http.StatusOK, map[string]any{"resume_data": json.RawMessage(`{}`)})
		return
	}
	trimmed := strings.TrimSpace(string(raw))
	if trimmed == "" || !json.Valid(raw) {
		trimmed = "{}"
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"resume_data": json.RawMessage(trimmed)})
}

type updateResumeDraftRequest struct {
	ResumeData json.RawMessage `json:"resume_data"`
}

// HandleAdminUpdateResumeDraft persists the structured JSON resume draft in portfolio_profile.
func (h *Handler) HandleAdminUpdateResumeDraft(w http.ResponseWriter, r *http.Request) {
	actor, _ := auth.CurrentUser(r.Context())
	r.Body = http.MaxBytesReader(w, r.Body, 512<<10)
	var req updateResumeDraftRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	if len(req.ResumeData) == 0 || !json.Valid(req.ResumeData) {
		httpx.WriteError(w, http.StatusBadRequest, "resume_data must be valid JSON")
		return
	}

	if _, err := h.pool.Exec(r.Context(), `
		UPDATE portfolio_profile
		SET resume_data = $1, updated_at = NOW()
	`, []byte(req.ResumeData)); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to save resume draft")
		return
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "PORTFOLIO_RESUME_DRAFT_UPDATED",
		IPAddress:   httpx.ClientIP(r),
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]any{
		"status":      "updated",
		"resume_data": req.ResumeData,
	})
}

// HandleCreateEntry adds an experience, education, skill, or achievement entry.
func (h *Handler) HandleCreateEntry(w http.ResponseWriter, r *http.Request) {
	var req Entry
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	var id string
	err := h.pool.QueryRow(r.Context(), `
		INSERT INTO portfolio_entries (entry_type, title, subtitle, description, text_direction, sort_order)
		VALUES ($1, $2, $3, $4, $5, $6)
		RETURNING id::text
	`, req.EntryType, strings.TrimSpace(req.Title), strings.TrimSpace(req.Subtitle), req.Description, normalizeDirection(req.TextDirection), req.SortOrder).Scan(&id)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "failed to create entry")
		return
	}
	httpx.WriteJSON(w, http.StatusCreated, map[string]string{"id": id})
}

// HandleUpdateEntry updates an existing portfolio entry.
func (h *Handler) HandleUpdateEntry(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var req Entry
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	tag, err := h.pool.Exec(r.Context(), `
		UPDATE portfolio_entries
		SET entry_type = $1, title = $2, subtitle = $3, description = $4, text_direction = $5, sort_order = $6, updated_at = NOW()
		WHERE id = $7
	`, req.EntryType, strings.TrimSpace(req.Title), strings.TrimSpace(req.Subtitle), req.Description, normalizeDirection(req.TextDirection), req.SortOrder, id)
	if err != nil || tag.RowsAffected() == 0 {
		httpx.WriteError(w, http.StatusBadRequest, "failed to update entry")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "updated"})
}

// HandleDeleteEntry deletes a portfolio entry.
func (h *Handler) HandleDeleteEntry(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var imageKey string
	if err := h.pool.QueryRow(r.Context(), `DELETE FROM portfolio_entries WHERE id = $1 RETURNING image_s3_key`, id).Scan(&imageKey); err == nil {
		if imageKey != "" && h.storage != nil {
			_ = h.storage.DeleteObject(r.Context(), imageKey)
		}
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

// HandlePublicEntryImage streams an entry's attached image (e.g. certificate or photo) from S3/Silo.
func (h *Handler) HandlePublicEntryImage(w http.ResponseWriter, r *http.Request) {
	if h.storage == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "object storage unavailable")
		return
	}
	id := r.PathValue("id")
	var s3Key, mimeType string
	if err := h.pool.QueryRow(r.Context(), `SELECT image_s3_key, image_mime_type FROM portfolio_entries WHERE id = $1`, id).Scan(&s3Key, &mimeType); err != nil || s3Key == "" {
		httpx.WriteError(w, http.StatusNotFound, "entry image not found")
		return
	}
	obj, err := h.storage.GetObject(r.Context(), s3Key)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to open entry image")
		return
	}
	defer func() { _ = obj.Close() }()

	if mimeType == "" {
		mimeType = "image/jpeg"
	}
	w.Header().Set("Content-Type", mimeType)
	w.Header().Set("Cache-Control", "public, max-age=300")
	_, _ = io.Copy(w, obj)
}

// HandleUploadEntryImage uploads or replaces an image for a portfolio entry.
func (h *Handler) HandleUploadEntryImage(w http.ResponseWriter, r *http.Request) {
	if h.storage == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "object storage unavailable")
		return
	}
	id := r.PathValue("id")
	if err := r.ParseMultipartForm(16 << 20); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid upload")
		return
	}
	file, header, err := r.FormFile("file")
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "file is required")
		return
	}
	defer func() { _ = file.Close() }()

	mimeType := header.Header.Get("Content-Type")
	if !strings.HasPrefix(mimeType, "image/") {
		httpx.WriteError(w, http.StatusBadRequest, "only image files are allowed")
		return
	}

	var prevKey string
	if err := h.pool.QueryRow(r.Context(), `SELECT image_s3_key FROM portfolio_entries WHERE id = $1`, id).Scan(&prevKey); err != nil {
		httpx.WriteError(w, http.StatusNotFound, "entry not found")
		return
	}

	tok, _ := crypto.GenerateToken(8)
	s3Key := fmt.Sprintf("portfolio/entries/%s-%s-%s", id, tok, filepath.Base(header.Filename))
	if err := h.storage.PutObject(r.Context(), s3Key, file, header.Size, mimeType); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to upload entry image")
		return
	}

	caption := strings.TrimSpace(r.FormValue("caption"))
	if _, err := h.pool.Exec(r.Context(), `
		UPDATE portfolio_entries
		SET image_s3_key = $1, image_mime_type = $2, image_caption = $3, updated_at = NOW()
		WHERE id = $4
	`, s3Key, mimeType, caption, id); err != nil {
		_ = h.storage.DeleteObject(r.Context(), s3Key)
		httpx.WriteError(w, http.StatusInternalServerError, "failed to save entry image")
		return
	}

	if prevKey != "" && prevKey != s3Key {
		_ = h.storage.DeleteObject(r.Context(), prevKey)
	}

	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "uploaded"})
}

// HandleDeleteEntryImage removes an image attached to a portfolio entry.
func (h *Handler) HandleDeleteEntryImage(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var prevKey string
	_ = h.pool.QueryRow(r.Context(), `SELECT image_s3_key FROM portfolio_entries WHERE id = $1`, id).Scan(&prevKey)

	if _, err := h.pool.Exec(r.Context(), `
		UPDATE portfolio_entries
		SET image_s3_key = '', image_mime_type = '', image_caption = '', updated_at = NOW()
		WHERE id = $1
	`, id); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to remove entry image")
		return
	}
	if prevKey != "" && h.storage != nil {
		_ = h.storage.DeleteObject(r.Context(), prevKey)
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

// HandleUploadProjectMedia uploads an image or demo video for a showcase project.
func (h *Handler) HandleUploadProjectMedia(w http.ResponseWriter, r *http.Request) {
	if h.storage == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "object storage unavailable")
		return
	}
	serviceID := r.PathValue("serviceId")
	if err := r.ParseMultipartForm(128 << 20); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid upload")
		return
	}
	file, header, err := r.FormFile("file")
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "file is required")
		return
	}
	defer func() { _ = file.Close() }()

	mimeType := inferMediaMime(header.Filename, header.Header.Get("Content-Type"))
	mediaType := "image"
	if strings.HasPrefix(mimeType, "video/") {
		mediaType = "video"
	}

	sortOrder, err := strconv.Atoi(strings.TrimSpace(r.FormValue("sort_order")))
	if err != nil || r.FormValue("sort_order") == "" {
		var nextOrder int
		_ = h.pool.QueryRow(r.Context(), `
			SELECT COALESCE(MAX(sort_order), 0) + 10
			FROM project_media
			WHERE service_id = $1
		`, serviceID).Scan(&nextOrder)
		sortOrder = nextOrder
	}

	tok, _ := crypto.GenerateToken(10)
	s3Key := fmt.Sprintf("portfolio/media/%s-%s", tok, filepath.Base(header.Filename))
	if err := h.storage.PutObject(r.Context(), s3Key, file, header.Size, mimeType); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to upload media")
		return
	}

	caption := strings.TrimSpace(r.FormValue("caption"))
	var id string
	err = h.pool.QueryRow(r.Context(), `
		INSERT INTO project_media (service_id, media_type, s3_key, mime_type, caption, sort_order)
		VALUES ($1, $2, $3, $4, $5, $6)
		RETURNING id::text
	`, serviceID, mediaType, s3Key, mimeType, caption, sortOrder).Scan(&id)
	if err != nil {
		_ = h.storage.DeleteObject(r.Context(), s3Key)
		httpx.WriteError(w, http.StatusBadRequest, "failed to save media metadata")
		return
	}

	httpx.WriteJSON(w, http.StatusCreated, map[string]any{
		"id":         id,
		"media_type": mediaType,
		"caption":    caption,
		"sort_order": sortOrder,
	})
}

type updateMediaRequest struct {
	Caption   string `json:"caption"`
	SortOrder int    `json:"sort_order"`
}

// HandleUpdateMedia updates a project gallery item's caption and sort order.
func (h *Handler) HandleUpdateMedia(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var req updateMediaRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	tag, err := h.pool.Exec(r.Context(), `
		UPDATE project_media
		SET caption = $1, sort_order = $2
		WHERE id = $3
	`, strings.TrimSpace(req.Caption), req.SortOrder, id)
	if err != nil || tag.RowsAffected() == 0 {
		httpx.WriteError(w, http.StatusNotFound, "media item not found")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "updated"})
}

// HandleDeleteMedia deletes a project media item.
func (h *Handler) HandleDeleteMedia(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var s3Key string
	if err := h.pool.QueryRow(r.Context(), `DELETE FROM project_media WHERE id = $1 RETURNING s3_key`, id).Scan(&s3Key); err == nil {
		if h.storage != nil {
			_ = h.storage.DeleteObject(r.Context(), s3Key)
		}
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

// HandlePublicProjectBySlug returns a single public Stealth Showcase Case Study page by slug.
func (h *Handler) HandlePublicProjectBySlug(w http.ResponseWriter, r *http.Request) {
	slug := strings.TrimSpace(r.PathValue("slug"))
	if slug == "" {
		httpx.WriteError(w, http.StatusBadRequest, "slug is required")
		return
	}

	var p PublicProject
	var stackRaw []byte
	err := h.pool.QueryRow(r.Context(), `
		SELECT id::text, slug, name, description, content_markdown, content_source,
		       github_synced_at, tech_stack, github_url,
		       live_url, live_url_label, allow_access_request, access_request_label, is_featured, text_direction
		FROM projects_services
		WHERE slug = $1 AND (show_in_portfolio = TRUE OR access_mode = 'public') AND maintenance_mode = FALSE
		LIMIT 1
	`, slug).Scan(
		&p.ID, &p.Slug, &p.Name, &p.Description, &p.ContentMarkdown, &p.ContentSource,
		&p.GithubSyncedAt, &stackRaw, &p.GithubURL,
		&p.LiveURL, &p.LiveURLLabel, &p.AllowAccessRequest, &p.AccessRequestLabel, &p.IsFeatured, &p.TextDirection,
	)
	if err != nil {
		httpx.WriteError(w, http.StatusNotFound, "project not found")
		return
	}
	p.TextDirection = normalizeDirection(p.TextDirection)
	_ = json.Unmarshal(stackRaw, &p.TechStack)
	if p.TechStack == nil {
		p.TechStack = []string{}
	}
	p.Media = h.listMediaForService(r, p.ID)

	httpx.WriteJSON(w, http.StatusOK, map[string]any{"project": p})
}

func (h *Handler) listMediaForService(r *http.Request, serviceID string) []MediaItem {
	items := make([]MediaItem, 0)
	rows, err := h.pool.Query(r.Context(), `
		SELECT id::text, service_id::text, media_type, caption, sort_order
		FROM project_media
		WHERE service_id = $1
		ORDER BY sort_order ASC, created_at ASC
	`, serviceID)
	if err != nil {
		return items
	}
	defer rows.Close()
	for rows.Next() {
		var m MediaItem
		if rows.Scan(&m.ID, &m.ServiceID, &m.MediaType, &m.Caption, &m.SortOrder) == nil {
			items = append(items, m)
		}
	}
	return items
}

// HandleAdminListProjects lists all projects with full Case Study markdown, GitHub sync info, and media.
func (h *Handler) HandleAdminListProjects(w http.ResponseWriter, r *http.Request) {
	rows, err := h.pool.Query(r.Context(), `
		SELECT id::text, slug, name, description, content_markdown, content_source,
		       github_synced_at, show_in_portfolio, tech_stack, github_url,
		       live_url, live_url_label, allow_access_request, access_request_label, is_featured, text_direction
		FROM projects_services
		ORDER BY created_at DESC
	`)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to list projects")
		return
	}
	defer rows.Close()

	projects := make([]PublicProject, 0)
	projIndex := make(map[string]int)
	for rows.Next() {
		var p PublicProject
		var stackRaw []byte
		if rows.Scan(
			&p.ID, &p.Slug, &p.Name, &p.Description, &p.ContentMarkdown, &p.ContentSource,
			&p.GithubSyncedAt, &p.ShowInPortfolio, &stackRaw, &p.GithubURL,
			&p.LiveURL, &p.LiveURLLabel, &p.AllowAccessRequest, &p.AccessRequestLabel, &p.IsFeatured, &p.TextDirection,
		) == nil {
			p.TextDirection = normalizeDirection(p.TextDirection)
			_ = json.Unmarshal(stackRaw, &p.TechStack)
			if p.TechStack == nil {
				p.TechStack = []string{}
			}
			p.Media = []MediaItem{}
			projIndex[p.ID] = len(projects)
			projects = append(projects, p)
		}
	}

	mRows, err := h.pool.Query(r.Context(), `
		SELECT id::text, service_id::text, media_type, caption, sort_order
		FROM project_media
		ORDER BY sort_order ASC, created_at ASC
	`)
	if err == nil {
		defer mRows.Close()
		for mRows.Next() {
			var m MediaItem
			if mRows.Scan(&m.ID, &m.ServiceID, &m.MediaType, &m.Caption, &m.SortOrder) == nil {
				if idx, ok := projIndex[m.ServiceID]; ok {
					projects[idx].Media = append(projects[idx].Media, m)
				}
			}
		}
	}

	httpx.WriteJSON(w, http.StatusOK, map[string]any{"projects": projects})
}

type updateProjectContentRequest struct {
	Description        string   `json:"description"`
	GithubURL          string   `json:"github_url"`
	LiveURL            string   `json:"live_url"`
	LiveURLLabel       string   `json:"live_url_label"`
	AllowAccessRequest bool     `json:"allow_access_request"`
	AccessRequestLabel string   `json:"access_request_label"`
	IsFeatured         *bool    `json:"is_featured"`
	TextDirection      string   `json:"text_direction"`
	TechStack          []string `json:"tech_stack"`
	ContentMarkdown    string   `json:"content_markdown"`
	ContentSource      string   `json:"content_source"`
	ShowInPortfolio    bool     `json:"show_in_portfolio"`
}

// HandleAdminUpdateProject updates a project's dedicated Case Study page content and visibility.
func (h *Handler) HandleAdminUpdateProject(w http.ResponseWriter, r *http.Request) {
	actor, _ := auth.CurrentUser(r.Context())
	id := r.PathValue("id")

	var req updateProjectContentRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	if req.ContentSource == "" {
		req.ContentSource = "manual"
	}
	liveLabel := strings.TrimSpace(req.LiveURLLabel)
	if liveLabel == "" {
		liveLabel = "Live Demo"
	}
	reqLabel := strings.TrimSpace(req.AccessRequestLabel)
	if reqLabel == "" {
		reqLabel = "Request Demo Access"
	}
	isFeatured := true
	if req.IsFeatured != nil {
		isFeatured = *req.IsFeatured
	}
	stackJSON, _ := json.Marshal(req.TechStack)
	if len(req.TechStack) == 0 {
		stackJSON = []byte("[]")
	}

	tag, err := h.pool.Exec(r.Context(), `
		UPDATE projects_services
		SET description = $1,
		    github_url = $2,
		    live_url = $3,
		    live_url_label = $4,
		    allow_access_request = $5,
		    access_request_label = $6,
		    is_featured = $7,
		    text_direction = $8,
		    tech_stack = $9,
		    content_markdown = $10,
		    content_source = $11,
		    show_in_portfolio = $12,
		    updated_at = NOW()
		WHERE id = $13
	`, strings.TrimSpace(req.Description), strings.TrimSpace(req.GithubURL),
		strings.TrimSpace(req.LiveURL), liveLabel, req.AllowAccessRequest, reqLabel, isFeatured,
		normalizeDirection(req.TextDirection), stackJSON, req.ContentMarkdown, req.ContentSource, req.ShowInPortfolio, id)
	if err != nil || tag.RowsAffected() == 0 {
		httpx.WriteError(w, http.StatusBadRequest, "failed to update project content")
		return
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "PROJECT_CONTENT_UPDATED",
		TargetType:  "service",
		TargetID:    id,
		IPAddress:   httpx.ClientIP(r),
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "updated"})
}

type importGitHubRequest struct {
	GithubURL string `json:"github_url"`
}

// HandleAdminImportGitHub fetches README.md and repo metadata from GitHub and saves it to the project page.
func (h *Handler) HandleAdminImportGitHub(w http.ResponseWriter, r *http.Request) {
	actor, _ := auth.CurrentUser(r.Context())
	id := r.PathValue("id")

	var req importGitHubRequest
	_ = json.NewDecoder(r.Body).Decode(&req)

	var currentDesc, currentGithub string
	var stackRaw []byte
	err := h.pool.QueryRow(r.Context(), `
		SELECT description, github_url, tech_stack
		FROM projects_services
		WHERE id = $1
	`, id).Scan(&currentDesc, &currentGithub, &stackRaw)
	if err != nil {
		httpx.WriteError(w, http.StatusNotFound, "project not found")
		return
	}

	targetURL := strings.TrimSpace(req.GithubURL)
	if targetURL == "" {
		targetURL = strings.TrimSpace(currentGithub)
	}
	if targetURL == "" {
		httpx.WriteError(w, http.StatusBadRequest, "github_url is required")
		return
	}

	imported, err := FetchGitHubRepoReadme(r.Context(), h.githubAPIBase, targetURL, h.cfg.GithubToken)
	if err != nil {
		httpx.WriteError(w, http.StatusBadGateway, err.Error())
		return
	}

	var currentStack []string
	_ = json.Unmarshal(stackRaw, &currentStack)
	if len(currentStack) == 0 && len(imported.Topics) > 0 {
		currentStack = imported.Topics
	}
	if currentStack == nil {
		currentStack = []string{}
	}
	newStackJSON, _ := json.Marshal(currentStack)

	newDesc := strings.TrimSpace(currentDesc)
	if newDesc == "" && imported.Description != "" {
		newDesc = imported.Description
	}

	var syncedAt time.Time
	err = h.pool.QueryRow(r.Context(), `
		UPDATE projects_services
		SET github_url = $1,
		    description = $2,
		    tech_stack = $3,
		    content_markdown = $4,
		    content_source = 'github',
		    github_synced_at = NOW(),
		    updated_at = NOW()
		WHERE id = $5
		RETURNING github_synced_at
	`, targetURL, newDesc, newStackJSON, imported.ReadmeMD, id).Scan(&syncedAt)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to save imported README")
		return
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "PROJECT_GITHUB_IMPORTED",
		TargetType:  "service",
		TargetID:    id,
		IPAddress:   httpx.ClientIP(r),
		Metadata:    map[string]any{"github_url": targetURL},
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]any{
		"status":           "imported",
		"github_url":       targetURL,
		"description":      newDesc,
		"tech_stack":       currentStack,
		"content_markdown": imported.ReadmeMD,
		"content_source":   "github",
		"github_synced_at": syncedAt,
	})
}
