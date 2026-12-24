package portfolio

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"time"

	"github.com/alinekoeerad/personal-tech-hub/backend/internal/httpx"
)

type resumeHeaderPayload struct {
	FullName string `json:"fullName"`
	Title    string `json:"title"`
	Email    string `json:"email"`
	Phone    string `json:"phone"`
	Location string `json:"location"`
	Website  string `json:"website"`
	Github   string `json:"github"`
	Linkedin string `json:"linkedin"`
}

type resumeExperiencePayload struct {
	ID        string   `json:"id"`
	Role      string   `json:"role"`
	Company   string   `json:"company"`
	Location  string   `json:"location"`
	StartDate string   `json:"startDate"`
	EndDate   string   `json:"endDate"`
	Bullets   []string `json:"bullets"`
}

type resumeEducationPayload struct {
	ID          string `json:"id"`
	Degree      string `json:"degree"`
	Institution string `json:"institution"`
	Date        string `json:"date"`
	Details     string `json:"details"`
}

type resumeSkillPayload struct {
	ID       string `json:"id"`
	Category string `json:"category"`
	Items    string `json:"items"`
}

type resumeProjectPayload struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	TechStack   string `json:"techStack"`
	Link        string `json:"link"`
	Description string `json:"description"`
}

type resumeAchievementPayload struct {
	ID     string `json:"id"`
	Title  string `json:"title"`
	Issuer string `json:"issuer"`
	Date   string `json:"date"`
}

type resumePayload struct {
	Template     string                     `json:"template"`
	AccentColor  string                     `json:"accentColor"`
	Header       resumeHeaderPayload        `json:"header"`
	Summary      string                     `json:"summary"`
	Experience   []resumeExperiencePayload  `json:"experience"`
	Education    []resumeEducationPayload   `json:"education"`
	Skills       []resumeSkillPayload       `json:"skills"`
	Projects     []resumeProjectPayload     `json:"projects"`
	Achievements []resumeAchievementPayload `json:"achievements"`
}

type translateResumeRequest struct {
	SourceLang string        `json:"source_lang"`
	TargetLang string        `json:"target_lang"`
	Data       resumePayload `json:"data"`
}

// HandleAdminTranslateResume translates a resume draft between English and Persian
// while strictly preserving technical terms, acronyms, URLs, and identifiers.
func (h *Handler) HandleAdminTranslateResume(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, 512<<10)
	var req translateResumeRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	src := strings.ToLower(strings.TrimSpace(req.SourceLang))
	tgt := strings.ToLower(strings.TrimSpace(req.TargetLang))
	if (src != "en" && src != "fa") || (tgt != "en" && tgt != "fa") || src == tgt {
		httpx.WriteError(w, http.StatusBadRequest, "source_lang and target_lang must be distinct 'en'/'fa'")
		return
	}

	ctx, cancel := context.WithTimeout(r.Context(), 45*time.Second)
	defer cancel()

	if strings.TrimSpace(h.cfg.GeminiAPIKey) != "" {
		translated, err := h.translateWithGemini(ctx, src, tgt, req.Data)
		if err == nil {
			mergeNonTranslatable(&translated, req.Data)
			httpx.WriteJSON(w, http.StatusOK, map[string]any{
				"data":     translated,
				"provider": "gemini",
			})
			return
		}
		h.logger.Warn("gemini resume translation failed, falling back", "error", err)
	}

	translated, err := h.translateWithFallback(ctx, src, tgt, req.Data)
	if err != nil {
		httpx.WriteError(w, http.StatusBadGateway, "resume translation failed")
		return
	}
	mergeNonTranslatable(&translated, req.Data)
	httpx.WriteJSON(w, http.StatusOK, map[string]any{
		"data":     translated,
		"provider": "fallback",
	})
}

func mergeNonTranslatable(dst *resumePayload, src resumePayload) {
	dst.Template = src.Template
	dst.AccentColor = src.AccentColor
	dst.Header.Email = src.Header.Email
	dst.Header.Phone = src.Header.Phone
	dst.Header.Website = src.Header.Website
	dst.Header.Github = src.Header.Github
	dst.Header.Linkedin = src.Header.Linkedin

	for i := range dst.Experience {
		if i < len(src.Experience) {
			dst.Experience[i].ID = src.Experience[i].ID
		}
	}
	for i := range dst.Education {
		if i < len(src.Education) {
			dst.Education[i].ID = src.Education[i].ID
		}
	}
	for i := range dst.Skills {
		if i < len(src.Skills) {
			dst.Skills[i].ID = src.Skills[i].ID
			if strings.TrimSpace(dst.Skills[i].Items) == "" {
				dst.Skills[i].Items = src.Skills[i].Items
			}
		}
	}
	for i := range dst.Projects {
		if i < len(src.Projects) {
			dst.Projects[i].ID = src.Projects[i].ID
			dst.Projects[i].TechStack = src.Projects[i].TechStack
			dst.Projects[i].Link = src.Projects[i].Link
		}
	}
	for i := range dst.Achievements {
		if i < len(src.Achievements) {
			dst.Achievements[i].ID = src.Achievements[i].ID
		}
	}
}

func (h *Handler) translateWithGemini(ctx context.Context, src, tgt string, data resumePayload) (resumePayload, error) {
	model := strings.TrimSpace(h.cfg.GeminiModel)
	if model == "" {
		model = "gemini-2.5-flash"
	}

	targetName := "Persian (Farsi)"
	sourceName := "English"
	if tgt == "en" {
		targetName = "English"
		sourceName = "Persian (Farsi)"
	}

	inputJSON, err := json.Marshal(data)
	if err != nil {
		return data, err
	}

	systemPrompt := fmt.Sprintf(`You are an expert technical resume translator translating a software/AI engineering resume from %s to %s.
STRICT RULES:
1. Return ONLY valid JSON matching the exact input JSON schema and array lengths.
2. NEVER translate, transliterate, or alter programming languages, frameworks, libraries, tools, protocols, acronyms, cloud services, or technical identifiers (e.g., Go, Python, TypeScript, JavaScript, React, Next.js, FastAPI, Docker, Kubernetes, PostgreSQL, Redis, Qdrant, MinIO, S3, RAG, LLM, AI, API, REST, gRPC, CI/CD, Git, Linux, C++, C#, .NET, SQLite, Tailwind CSS, Prometheus, Grafana). Keep them in their exact English spelling and casing.
3. Do NOT translate email addresses, phone numbers, URLs, IDs, or projects[].techStack.
4. Keep the tone concise, natural, and professional for a senior engineering resume.
5. For skills[].items, keep technical tool/language names in English verbatim and only translate descriptive words if any.`, sourceName, targetName)

	bodyPayload := map[string]any{
		"systemInstruction": map[string]any{
			"parts": []map[string]string{{"text": systemPrompt}},
		},
		"contents": []map[string]any{
			{
				"role":  "user",
				"parts": []map[string]string{{"text": string(inputJSON)}},
			},
		},
		"generationConfig": map[string]any{
			"responseMimeType": "application/json",
			"temperature":      0.2,
		},
	}

	rawReq, err := json.Marshal(bodyPayload)
	if err != nil {
		return data, err
	}

	endpoint := fmt.Sprintf(
		"https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent?key=%s",
		url.PathEscape(model),
		url.QueryEscape(strings.TrimSpace(h.cfg.GeminiAPIKey)),
	)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(rawReq))
	if err != nil {
		return data, err
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := (&http.Client{Timeout: 40 * time.Second}).Do(req)
	if err != nil {
		return data, err
	}
	defer func() { _ = resp.Body.Close() }()

	respBytes, err := io.ReadAll(io.LimitReader(resp.Body, 2<<20))
	if err != nil {
		return data, err
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return data, fmt.Errorf("gemini status %d", resp.StatusCode)
	}

	var parsed struct {
		Candidates []struct {
			Content struct {
				Parts []struct {
					Text string `json:"text"`
				} `json:"parts"`
			} `json:"content"`
		} `json:"candidates"`
	}
	if err := json.Unmarshal(respBytes, &parsed); err != nil {
		return data, err
	}
	if len(parsed.Candidates) == 0 || len(parsed.Candidates[0].Content.Parts) == 0 {
		return data, fmt.Errorf("empty gemini response")
	}

	text := strings.TrimSpace(parsed.Candidates[0].Content.Parts[0].Text)
	text = strings.TrimPrefix(text, "```json")
	text = strings.TrimPrefix(text, "```")
	text = strings.TrimSuffix(text, "```")
	text = strings.TrimSpace(text)

	var out resumePayload
	if err := json.Unmarshal([]byte(text), &out); err != nil {
		return data, err
	}
	return out, nil
}

// techTokenPattern matches English technical tokens (e.g. Next.js, C++, C#, .NET, CI/CD, RAG, v2.1, CamelCase).
var techTokenPattern = regexp.MustCompile(`(?i)\b(?:c\+\+|c#|\.net|[a-z0-9]+(?:[._/+-][a-z0-9#]+)+)\b|\b[A-Z]{2,}[0-9]*\b|\b[a-z]+[A-Z][A-Za-z0-9]*\b`)

func (h *Handler) translateWithFallback(ctx context.Context, src, tgt string, data resumePayload) (resumePayload, error) {
	// Collect known skill/tech terms to preserve verbatim
	protectedTerms := make(map[string]bool)
	for _, p := range data.Projects {
		for _, t := range strings.Split(p.TechStack, ",") {
			if s := strings.TrimSpace(t); len(s) >= 2 {
				protectedTerms[s] = true
			}
		}
	}
	for _, sk := range data.Skills {
		for _, t := range strings.Split(sk.Items, ",") {
			if s := strings.TrimSpace(t); len(s) >= 2 {
				protectedTerms[s] = true
			}
		}
	}

	translate := func(text string) string {
		trimmed := strings.TrimSpace(text)
		if trimmed == "" {
			return text
		}
		masked, tokens := maskTechTerms(trimmed, protectedTerms)
		tr, err := callPublicTranslate(ctx, src, tgt, masked)
		if err != nil {
			return text
		}
		return unmaskTechTerms(tr, tokens)
	}

	out := data
	out.Header.FullName = translate(data.Header.FullName)
	out.Header.Title = translate(data.Header.Title)
	out.Header.Location = translate(data.Header.Location)
	out.Summary = translate(data.Summary)

	out.Experience = make([]resumeExperiencePayload, len(data.Experience))
	for i, e := range data.Experience {
		out.Experience[i] = e
		out.Experience[i].Role = translate(e.Role)
		out.Experience[i].Company = translate(e.Company)
		out.Experience[i].Location = translate(e.Location)
		out.Experience[i].StartDate = translate(e.StartDate)
		out.Experience[i].EndDate = translate(e.EndDate)
		out.Experience[i].Bullets = make([]string, len(e.Bullets))
		for j, b := range e.Bullets {
			out.Experience[i].Bullets[j] = translate(b)
		}
	}

	out.Education = make([]resumeEducationPayload, len(data.Education))
	for i, ed := range data.Education {
		out.Education[i] = ed
		out.Education[i].Degree = translate(ed.Degree)
		out.Education[i].Institution = translate(ed.Institution)
		out.Education[i].Date = translate(ed.Date)
		out.Education[i].Details = translate(ed.Details)
	}

	out.Skills = make([]resumeSkillPayload, len(data.Skills))
	for i, sk := range data.Skills {
		out.Skills[i] = sk
		out.Skills[i].Category = translate(sk.Category)
	}

	out.Projects = make([]resumeProjectPayload, len(data.Projects))
	for i, p := range data.Projects {
		out.Projects[i] = p
		out.Projects[i].Name = translate(p.Name)
		out.Projects[i].Description = translate(p.Description)
	}

	out.Achievements = make([]resumeAchievementPayload, len(data.Achievements))
	for i, a := range data.Achievements {
		out.Achievements[i] = a
		out.Achievements[i].Title = translate(a.Title)
		out.Achievements[i].Issuer = translate(a.Issuer)
		out.Achievements[i].Date = translate(a.Date)
	}

	return out, nil
}

func maskTechTerms(input string, protected map[string]bool) (string, []string) {
	var tokens []string
	masked := input

	for term := range protected {
		if strings.Contains(masked, term) {
			ph := fmt.Sprintf("[[T%d]]", len(tokens))
			tokens = append(tokens, term)
			masked = strings.ReplaceAll(masked, term, ph)
		}
	}

	masked = techTokenPattern.ReplaceAllStringFunc(masked, func(m string) string {
		if strings.HasPrefix(m, "[[T") {
			return m
		}
		ph := fmt.Sprintf("[[T%d]]", len(tokens))
		tokens = append(tokens, m)
		return ph
	})

	return masked, tokens
}

func unmaskTechTerms(translated string, tokens []string) string {
	out := translated
	for i, tok := range tokens {
		ph := fmt.Sprintf("[[T%d]]", i)
		out = strings.ReplaceAll(out, ph, tok)
		out = strings.ReplaceAll(out, fmt.Sprintf("[[ T%d ]]", i), tok)
	}
	return out
}

func callPublicTranslate(ctx context.Context, src, tgt, text string) (string, error) {
	endpoint := fmt.Sprintf(
		"https://translate.googleapis.com/translate_a/single?client=gtx&sl=%s&tl=%s&dt=t&q=%s",
		url.QueryEscape(src),
		url.QueryEscape(tgt),
		url.QueryEscape(text),
	)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return "", err
	}
	resp, err := (&http.Client{Timeout: 12 * time.Second}).Do(req)
	if err != nil {
		return "", err
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("translate status %d", resp.StatusCode)
	}
	body, err := io.ReadAll(io.LimitReader(resp.Body, 512<<10))
	if err != nil {
		return "", err
	}
	var raw []any
	if err := json.Unmarshal(body, &raw); err != nil || len(raw) == 0 {
		return "", fmt.Errorf("invalid translate response")
	}
	segments, ok := raw[0].([]any)
	if !ok {
		return "", fmt.Errorf("unexpected translate format")
	}
	var sb strings.Builder
	for _, seg := range segments {
		if arr, ok := seg.([]any); ok && len(arr) > 0 {
			if s, ok := arr[0].(string); ok {
				sb.WriteString(s)
			}
		}
	}
	return sb.String(), nil
}
