package portfolio

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"path/filepath"
	"regexp"
	"strings"
	"time"

	"github.com/alinekoeerad/personal-tech-hub/backend/internal/audit"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/auth"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/crypto"
	"github.com/alinekoeerad/personal-tech-hub/backend/internal/httpx"
)

// GarageMedia represents an inline image, video, or downloadable file attached to a Garage post.
type GarageMedia struct {
	ID        string `json:"id"`
	PostID    string `json:"post_id"`
	MediaType string `json:"media_type"`
	Caption   string `json:"caption"`
	Filename  string `json:"filename"`
	SizeBytes int64  `json:"size_bytes"`
}

// GaragePost represents a bilingual (EN/FA) Garage blog / fun-project post.
type GaragePost struct {
	ID              string        `json:"id"`
	Slug            string        `json:"slug"`
	Title           string        `json:"title"`
	Summary         string        `json:"summary"`
	ContentMarkdown string        `json:"content_markdown,omitempty"`
	Language        string        `json:"language"`
	Tags            []string      `json:"tags"`
	GithubURL       string        `json:"github_url"`
	LiveURL         string        `json:"live_url"`
	HasCover        bool          `json:"has_cover"`
	IsPublished     bool          `json:"is_published"`
	IsPinned        bool          `json:"is_pinned"`
	ViewCount       int64         `json:"view_count"`
	PublishedAt     *time.Time    `json:"published_at,omitempty"`
	CreatedAt       time.Time     `json:"created_at"`
	UpdatedAt       time.Time     `json:"updated_at"`
	Media           []GarageMedia `json:"media,omitempty"`
}

var nonSlugChars = regexp.MustCompile(`[^a-z0-9]+`)

func slugify(raw string) string {
	s := strings.ToLower(strings.TrimSpace(raw))
	s = nonSlugChars.ReplaceAllString(s, "-")
	s = strings.Trim(s, "-")
	if s == "" {
		tok, _ := crypto.GenerateToken(4)
		return "post-" + strings.ToLower(tok)
	}
	return s
}

func (h *Handler) listGarageMediaForPost(r *http.Request, postID string) []GarageMedia {
	items := make([]GarageMedia, 0)
	rows, err := h.pool.Query(r.Context(), `
		SELECT id::text, post_id::text, media_type, caption, filename, size_bytes
		FROM garage_media
		WHERE post_id = $1
		ORDER BY created_at ASC
	`, postID)
	if err != nil {
		return items
	}
	defer rows.Close()
	for rows.Next() {
		var m GarageMedia
		if rows.Scan(&m.ID, &m.PostID, &m.MediaType, &m.Caption, &m.Filename, &m.SizeBytes) == nil {
			items = append(items, m)
		}
	}
	return items
}

// HandlePublicListGarage returns all published Garage posts ordered by is_pinned DESC, view_count DESC.
func (h *Handler) HandlePublicListGarage(w http.ResponseWriter, r *http.Request) {
	rows, err := h.pool.Query(r.Context(), `
		SELECT id::text, slug, title, summary, language, tags, github_url, live_url,
		       cover_s3_key, is_published, is_pinned, view_count, published_at, created_at, updated_at
		FROM garage_posts
		WHERE is_published = TRUE
		ORDER BY is_pinned DESC, view_count DESC, COALESCE(published_at, created_at) DESC
	`)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to load garage posts")
		return
	}
	defer rows.Close()

	posts := make([]GaragePost, 0)
	for rows.Next() {
		var p GaragePost
		var tagsRaw []byte
		var coverKey string
		if rows.Scan(
			&p.ID, &p.Slug, &p.Title, &p.Summary, &p.Language, &tagsRaw,
			&p.GithubURL, &p.LiveURL, &coverKey,
			&p.IsPublished, &p.IsPinned, &p.ViewCount, &p.PublishedAt, &p.CreatedAt, &p.UpdatedAt,
		) == nil {
			p.HasCover = coverKey != ""
			_ = json.Unmarshal(tagsRaw, &p.Tags)
			if p.Tags == nil {
				p.Tags = []string{}
			}
			posts = append(posts, p)
		}
	}

	httpx.WriteJSON(w, http.StatusOK, map[string]any{"posts": posts})
}

// HandlePublicGetGaragePost increments view_count atomically and returns a published Garage post.
func (h *Handler) HandlePublicGetGaragePost(w http.ResponseWriter, r *http.Request) {
	slug := strings.TrimSpace(r.PathValue("slug"))
	if slug == "" {
		httpx.WriteError(w, http.StatusBadRequest, "slug is required")
		return
	}

	var p GaragePost
	var tagsRaw []byte
	var coverKey string
	err := h.pool.QueryRow(r.Context(), `
		UPDATE garage_posts
		SET view_count = view_count + 1
		WHERE slug = $1 AND is_published = TRUE
		RETURNING id::text, slug, title, summary, content_markdown, language, tags,
		          github_url, live_url, cover_s3_key, is_published, is_pinned,
		          view_count, published_at, created_at, updated_at
	`, slug).Scan(
		&p.ID, &p.Slug, &p.Title, &p.Summary, &p.ContentMarkdown, &p.Language, &tagsRaw,
		&p.GithubURL, &p.LiveURL, &coverKey,
		&p.IsPublished, &p.IsPinned, &p.ViewCount, &p.PublishedAt, &p.CreatedAt, &p.UpdatedAt,
	)
	if err != nil {
		httpx.WriteError(w, http.StatusNotFound, "post not found")
		return
	}
	p.HasCover = coverKey != ""
	_ = json.Unmarshal(tagsRaw, &p.Tags)
	if p.Tags == nil {
		p.Tags = []string{}
	}
	p.Media = h.listGarageMediaForPost(r, p.ID)

	httpx.WriteJSON(w, http.StatusOK, map[string]any{"post": p})
}

// HandlePublicGarageCover streams a Garage post's cover image from S3/Silo.
func (h *Handler) HandlePublicGarageCover(w http.ResponseWriter, r *http.Request) {
	if h.storage == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "object storage unavailable")
		return
	}
	id := r.PathValue("id")
	var key, mimeType string
	if err := h.pool.QueryRow(r.Context(), `
		SELECT cover_s3_key, cover_mime_type
		FROM garage_posts
		WHERE id = $1 AND is_published = TRUE
	`, id).Scan(&key, &mimeType); err != nil || key == "" {
		httpx.WriteError(w, http.StatusNotFound, "cover not found")
		return
	}
	obj, err := h.storage.GetObject(r.Context(), key)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to open cover")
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

// HandlePublicGarageMedia streams an inline image or video for a Garage post.
func (h *Handler) HandlePublicGarageMedia(w http.ResponseWriter, r *http.Request) {
	if h.storage == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "object storage unavailable")
		return
	}
	id := r.PathValue("id")
	var key, mimeType, mediaType, filename string
	if err := h.pool.QueryRow(r.Context(), `
		SELECT m.s3_key, m.mime_type, m.media_type, m.filename
		FROM garage_media m
		JOIN garage_posts p ON p.id = m.post_id
		WHERE m.id = $1 AND p.is_published = TRUE
	`, id).Scan(&key, &mimeType, &mediaType, &filename); err != nil || key == "" {
		httpx.WriteError(w, http.StatusNotFound, "media not found")
		return
	}
	obj, err := h.storage.GetObject(r.Context(), key)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to open media")
		return
	}
	defer func() { _ = obj.Close() }()

	if mimeType == "" {
		mimeType = "application/octet-stream"
	}
	w.Header().Set("Content-Type", mimeType)
	if mediaType == "file" {
		dlName := filename
		if dlName == "" {
			dlName = "attachment"
		}
		w.Header().Set("Content-Disposition", fmt.Sprintf(`attachment; filename="%s"`, strings.ReplaceAll(dlName, `"`, "")))
	}
	w.Header().Set("Cache-Control", "public, max-age=300")
	_, _ = io.Copy(w, obj)
}

// HandleAdminListGarage lists all Garage posts (drafts and published) with their media.
func (h *Handler) HandleAdminListGarage(w http.ResponseWriter, r *http.Request) {
	rows, err := h.pool.Query(r.Context(), `
		SELECT id::text, slug, title, summary, content_markdown, language, tags,
		       github_url, live_url, cover_s3_key, is_published, is_pinned,
		       view_count, published_at, created_at, updated_at
		FROM garage_posts
		ORDER BY is_pinned DESC, updated_at DESC
	`)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to list garage posts")
		return
	}
	defer rows.Close()

	posts := make([]GaragePost, 0)
	idxMap := make(map[string]int)
	for rows.Next() {
		var p GaragePost
		var tagsRaw []byte
		var coverKey string
		if rows.Scan(
			&p.ID, &p.Slug, &p.Title, &p.Summary, &p.ContentMarkdown, &p.Language, &tagsRaw,
			&p.GithubURL, &p.LiveURL, &coverKey,
			&p.IsPublished, &p.IsPinned, &p.ViewCount, &p.PublishedAt, &p.CreatedAt, &p.UpdatedAt,
		) == nil {
			p.HasCover = coverKey != ""
			_ = json.Unmarshal(tagsRaw, &p.Tags)
			if p.Tags == nil {
				p.Tags = []string{}
			}
			p.Media = []GarageMedia{}
			idxMap[p.ID] = len(posts)
			posts = append(posts, p)
		}
	}

	mRows, err := h.pool.Query(r.Context(), `
		SELECT id::text, post_id::text, media_type, caption, filename, size_bytes
		FROM garage_media
		ORDER BY created_at ASC
	`)
	if err == nil {
		defer mRows.Close()
		for mRows.Next() {
			var m GarageMedia
			if mRows.Scan(&m.ID, &m.PostID, &m.MediaType, &m.Caption, &m.Filename, &m.SizeBytes) == nil {
				if idx, ok := idxMap[m.PostID]; ok {
					posts[idx].Media = append(posts[idx].Media, m)
				}
			}
		}
	}

	httpx.WriteJSON(w, http.StatusOK, map[string]any{"posts": posts})
}

type garagePostPayload struct {
	Slug            string   `json:"slug"`
	Title           string   `json:"title"`
	Summary         string   `json:"summary"`
	ContentMarkdown string   `json:"content_markdown"`
	Language        string   `json:"language"`
	Tags            []string `json:"tags"`
	GithubURL       string   `json:"github_url"`
	LiveURL         string   `json:"live_url"`
	IsPublished     bool     `json:"is_published"`
	IsPinned        bool     `json:"is_pinned"`
}

// HandleAdminCreateGaragePost creates a new Garage post.
func (h *Handler) HandleAdminCreateGaragePost(w http.ResponseWriter, r *http.Request) {
	actor, _ := auth.CurrentUser(r.Context())
	var req garagePostPayload
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	title := strings.TrimSpace(req.Title)
	if title == "" {
		httpx.WriteError(w, http.StatusBadRequest, "title is required")
		return
	}
	slug := slugify(req.Slug)
	if strings.TrimSpace(req.Slug) == "" {
		slug = slugify(title)
	}
	lang := strings.ToLower(strings.TrimSpace(req.Language))
	if lang != "fa" {
		lang = "en"
	}
	tagsJSON, _ := json.Marshal(req.Tags)
	if len(req.Tags) == 0 {
		tagsJSON = []byte("[]")
	}

	var publishedAt *time.Time
	if req.IsPublished {
		now := time.Now().UTC()
		publishedAt = &now
	}

	var id string
	err := h.pool.QueryRow(r.Context(), `
		INSERT INTO garage_posts (
			slug, title, summary, content_markdown, language, tags,
			github_url, live_url, is_published, is_pinned, published_at
		)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
		RETURNING id::text
	`, slug, title, strings.TrimSpace(req.Summary), req.ContentMarkdown, lang, tagsJSON,
		strings.TrimSpace(req.GithubURL), strings.TrimSpace(req.LiveURL),
		req.IsPublished, req.IsPinned, publishedAt).Scan(&id)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "failed to create garage post (slug may already exist)")
		return
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "GARAGE_POST_CREATED",
		TargetType:  "garage_post",
		TargetID:    id,
		IPAddress:   httpx.ClientIP(r),
		Metadata:    map[string]any{"slug": slug},
	})

	httpx.WriteJSON(w, http.StatusCreated, map[string]string{"id": id, "slug": slug})
}

// HandleAdminUpdateGaragePost updates an existing Garage post.
func (h *Handler) HandleAdminUpdateGaragePost(w http.ResponseWriter, r *http.Request) {
	actor, _ := auth.CurrentUser(r.Context())
	id := r.PathValue("id")
	var req garagePostPayload
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	title := strings.TrimSpace(req.Title)
	if title == "" {
		httpx.WriteError(w, http.StatusBadRequest, "title is required")
		return
	}
	slug := slugify(req.Slug)
	if strings.TrimSpace(req.Slug) == "" {
		slug = slugify(title)
	}
	lang := strings.ToLower(strings.TrimSpace(req.Language))
	if lang != "fa" {
		lang = "en"
	}
	tagsJSON, _ := json.Marshal(req.Tags)
	if len(req.Tags) == 0 {
		tagsJSON = []byte("[]")
	}

	tag, err := h.pool.Exec(r.Context(), `
		UPDATE garage_posts
		SET slug = $1,
		    title = $2,
		    summary = $3,
		    content_markdown = $4,
		    language = $5,
		    tags = $6,
		    github_url = $7,
		    live_url = $8,
		    is_published = $9,
		    is_pinned = $10,
		    published_at = CASE WHEN $9 = TRUE THEN COALESCE(published_at, NOW()) ELSE published_at END,
		    updated_at = NOW()
		WHERE id = $11
	`, slug, title, strings.TrimSpace(req.Summary), req.ContentMarkdown, lang, tagsJSON,
		strings.TrimSpace(req.GithubURL), strings.TrimSpace(req.LiveURL),
		req.IsPublished, req.IsPinned, id)
	if err != nil || tag.RowsAffected() == 0 {
		httpx.WriteError(w, http.StatusBadRequest, "failed to update garage post")
		return
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "GARAGE_POST_UPDATED",
		TargetType:  "garage_post",
		TargetID:    id,
		IPAddress:   httpx.ClientIP(r),
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "updated", "slug": slug})
}

// HandleAdminDeleteGaragePost deletes a Garage post and cleans up its S3 cover and media.
func (h *Handler) HandleAdminDeleteGaragePost(w http.ResponseWriter, r *http.Request) {
	actor, _ := auth.CurrentUser(r.Context())
	id := r.PathValue("id")

	var coverKey string
	_ = h.pool.QueryRow(r.Context(), `SELECT cover_s3_key FROM garage_posts WHERE id = $1`, id).Scan(&coverKey)

	var mediaKeys []string
	mRows, err := h.pool.Query(r.Context(), `SELECT s3_key FROM garage_media WHERE post_id = $1`, id)
	if err == nil {
		for mRows.Next() {
			var k string
			if mRows.Scan(&k) == nil && k != "" {
				mediaKeys = append(mediaKeys, k)
			}
		}
		mRows.Close()
	}

	_, _ = h.pool.Exec(r.Context(), `DELETE FROM garage_posts WHERE id = $1`, id)

	if h.storage != nil {
		if coverKey != "" {
			_ = h.storage.DeleteObject(r.Context(), coverKey)
		}
		for _, k := range mediaKeys {
			_ = h.storage.DeleteObject(r.Context(), k)
		}
	}

	audit.Record(r.Context(), h.pool, h.logger, audit.Entry{
		ActorUserID: &actor.ID,
		ActorType:   "admin",
		Action:      "GARAGE_POST_DELETED",
		TargetType:  "garage_post",
		TargetID:    id,
		IPAddress:   httpx.ClientIP(r),
	})

	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

// HandleAdminUploadGarageCover uploads or replaces a Garage post's cover image.
func (h *Handler) HandleAdminUploadGarageCover(w http.ResponseWriter, r *http.Request) {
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
	if err := h.pool.QueryRow(r.Context(), `SELECT cover_s3_key FROM garage_posts WHERE id = $1`, id).Scan(&prevKey); err != nil {
		httpx.WriteError(w, http.StatusNotFound, "post not found")
		return
	}

	tok, _ := crypto.GenerateToken(8)
	s3Key := fmt.Sprintf("garage/covers/%s-%s-%s", id, tok, filepath.Base(header.Filename))
	if err := h.storage.PutObject(r.Context(), s3Key, file, header.Size, mimeType); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to upload cover")
		return
	}

	if _, err := h.pool.Exec(r.Context(), `
		UPDATE garage_posts
		SET cover_s3_key = $1, cover_mime_type = $2, updated_at = NOW()
		WHERE id = $3
	`, s3Key, mimeType, id); err != nil {
		_ = h.storage.DeleteObject(r.Context(), s3Key)
		httpx.WriteError(w, http.StatusInternalServerError, "failed to save cover")
		return
	}

	if prevKey != "" && prevKey != s3Key {
		_ = h.storage.DeleteObject(r.Context(), prevKey)
	}

	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "uploaded"})
}

// HandleAdminDeleteGarageCover removes a Garage post's cover image.
func (h *Handler) HandleAdminDeleteGarageCover(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var prevKey string
	_ = h.pool.QueryRow(r.Context(), `SELECT cover_s3_key FROM garage_posts WHERE id = $1`, id).Scan(&prevKey)

	_, _ = h.pool.Exec(r.Context(), `
		UPDATE garage_posts
		SET cover_s3_key = '', cover_mime_type = '', updated_at = NOW()
		WHERE id = $1
	`, id)
	if prevKey != "" && h.storage != nil {
		_ = h.storage.DeleteObject(r.Context(), prevKey)
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

// HandleAdminUploadGarageMedia uploads an inline image or video for a Garage post.
func (h *Handler) HandleAdminUploadGarageMedia(w http.ResponseWriter, r *http.Request) {
	if h.storage == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "object storage unavailable")
		return
	}
	postID := r.PathValue("id")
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

	mimeType := header.Header.Get("Content-Type")
	mediaType := "file"
	switch {
	case strings.HasPrefix(mimeType, "image/"):
		mediaType = "image"
	case strings.HasPrefix(mimeType, "video/"):
		mediaType = "video"
	}
	if mimeType == "" {
		mimeType = "application/octet-stream"
	}

	baseName := filepath.Base(header.Filename)
	tok, _ := crypto.GenerateToken(10)
	s3Key := fmt.Sprintf("garage/media/%s-%s-%s", postID, tok, baseName)
	if err := h.storage.PutObject(r.Context(), s3Key, file, header.Size, mimeType); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to upload media")
		return
	}

	caption := strings.TrimSpace(r.FormValue("caption"))
	var id string
	err = h.pool.QueryRow(r.Context(), `
		INSERT INTO garage_media (post_id, media_type, s3_key, mime_type, caption, filename, size_bytes)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
		RETURNING id::text
	`, postID, mediaType, s3Key, mimeType, caption, baseName, header.Size).Scan(&id)
	if err != nil {
		_ = h.storage.DeleteObject(r.Context(), s3Key)
		httpx.WriteError(w, http.StatusBadRequest, "failed to save media metadata")
		return
	}

	httpx.WriteJSON(w, http.StatusCreated, map[string]any{
		"id":         id,
		"media_type": mediaType,
		"caption":    caption,
		"filename":   baseName,
		"size_bytes": header.Size,
	})
}

// HandleAdminDeleteGarageMedia deletes an inline Garage media item.
func (h *Handler) HandleAdminDeleteGarageMedia(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var s3Key string
	if err := h.pool.QueryRow(r.Context(), `DELETE FROM garage_media WHERE id = $1 RETURNING s3_key`, id).Scan(&s3Key); err == nil {
		if s3Key != "" && h.storage != nil {
			_ = h.storage.DeleteObject(r.Context(), s3Key)
		}
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}
