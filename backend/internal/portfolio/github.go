package portfolio

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"time"
)

// GitHubImportResult contains metadata and README markdown fetched from GitHub.
type GitHubImportResult struct {
	Owner         string
	Repo          string
	DefaultBranch string
	Description   string
	Topics        []string
	ReadmeMD      string
}

var (
	mdLinkOrImageRegex = regexp.MustCompile(`(!?)\[([^\]]*)\]\(([^)\s]+)(\s+"[^"]*")?\)`)
	htmlSrcRegex       = regexp.MustCompile(`(?i)\bsrc\s*=\s*"([^"]+)"`)
	htmlHrefRegex      = regexp.MustCompile(`(?i)\bhref\s*=\s*"([^"]+)"`)
)

// ParseGitHubRepo extracts owner and repository name from a GitHub repository URL.
func ParseGitHubRepo(rawURL string) (string, string, error) {
	trimmed := strings.TrimSpace(rawURL)
	if trimmed == "" {
		return "", "", fmt.Errorf("github_url is required")
	}
	u, err := url.Parse(trimmed)
	if err != nil {
		return "", "", fmt.Errorf("invalid github_url: %w", err)
	}
	host := strings.ToLower(u.Hostname())
	if host != "github.com" && host != "www.github.com" {
		return "", "", fmt.Errorf("url must point to github.com")
	}
	parts := strings.Split(strings.Trim(u.Path, "/"), "/")
	if len(parts) < 2 || parts[0] == "" || parts[1] == "" {
		return "", "", fmt.Errorf("expected https://github.com/<owner>/<repo>")
	}
	owner := parts[0]
	repo := strings.TrimSuffix(parts[1], ".git")
	return owner, repo, nil
}

func isAbsoluteOrAnchor(target string) bool {
	lower := strings.ToLower(strings.TrimSpace(target))
	return lower == "" ||
		strings.HasPrefix(lower, "http://") ||
		strings.HasPrefix(lower, "https://") ||
		strings.HasPrefix(lower, "data:") ||
		strings.HasPrefix(lower, "mailto:") ||
		strings.HasPrefix(lower, "#")
}

// RewriteRelativeMarkdownLinks converts relative Markdown and HTML image/link paths into GitHub raw/blob URLs.
func RewriteRelativeMarkdownLinks(md, owner, repo, branch string) string {
	if branch == "" {
		branch = "main"
	}
	rawBase := fmt.Sprintf("https://raw.githubusercontent.com/%s/%s/%s/", owner, repo, branch)
	blobBase := fmt.Sprintf("https://github.com/%s/%s/blob/%s/", owner, repo, branch)

	out := mdLinkOrImageRegex.ReplaceAllStringFunc(md, func(match string) string {
		sub := mdLinkOrImageRegex.FindStringSubmatch(match)
		if len(sub) < 4 {
			return match
		}
		bang := sub[1]
		label := sub[2]
		target := sub[3]
		title := ""
		if len(sub) >= 5 {
			title = sub[4]
		}
		if isAbsoluteOrAnchor(target) {
			return match
		}
		cleanPath := strings.TrimPrefix(strings.TrimPrefix(target, "./"), "/")
		base := blobBase
		if bang == "!" {
			base = rawBase
		}
		return fmt.Sprintf("%s[%s](%s%s%s)", bang, label, base, cleanPath, title)
	})

	out = htmlSrcRegex.ReplaceAllStringFunc(out, func(match string) string {
		sub := htmlSrcRegex.FindStringSubmatch(match)
		if len(sub) < 2 || isAbsoluteOrAnchor(sub[1]) {
			return match
		}
		cleanPath := strings.TrimPrefix(strings.TrimPrefix(sub[1], "./"), "/")
		return fmt.Sprintf(`src="%s%s"`, rawBase, cleanPath)
	})

	out = htmlHrefRegex.ReplaceAllStringFunc(out, func(match string) string {
		sub := htmlHrefRegex.FindStringSubmatch(match)
		if len(sub) < 2 || isAbsoluteOrAnchor(sub[1]) {
			return match
		}
		cleanPath := strings.TrimPrefix(strings.TrimPrefix(sub[1], "./"), "/")
		return fmt.Sprintf(`href="%s%s"`, blobBase, cleanPath)
	})

	return out
}

// FetchGitHubRepoReadme fetches repository metadata and README.md content from GitHub REST API.
func FetchGitHubRepoReadme(ctx context.Context, apiBaseURL, rawURL, token string) (GitHubImportResult, error) {
	owner, repo, err := ParseGitHubRepo(rawURL)
	if err != nil {
		return GitHubImportResult{}, err
	}
	if apiBaseURL == "" {
		apiBaseURL = "https://api.github.com"
	}
	base := strings.TrimRight(apiBaseURL, "/")
	client := &http.Client{Timeout: 15 * time.Second}

	var repoMeta struct {
		Description   string   `json:"description"`
		DefaultBranch string   `json:"default_branch"`
		Topics        []string `json:"topics"`
	}
	if err := fetchGitHubJSON(ctx, client, fmt.Sprintf("%s/repos/%s/%s", base, owner, repo), token, &repoMeta); err != nil {
		return GitHubImportResult{}, fmt.Errorf("fetch repo metadata: %w", err)
	}
	if repoMeta.DefaultBranch == "" {
		repoMeta.DefaultBranch = "main"
	}

	var readmeMeta struct {
		Content  string `json:"content"`
		Encoding string `json:"encoding"`
	}
	if err := fetchGitHubJSON(ctx, client, fmt.Sprintf("%s/repos/%s/%s/readme", base, owner, repo), token, &readmeMeta); err != nil {
		return GitHubImportResult{}, fmt.Errorf("fetch README: %w", err)
	}

	rawMD := readmeMeta.Content
	if strings.EqualFold(readmeMeta.Encoding, "base64") {
		cleaned := strings.ReplaceAll(readmeMeta.Content, "\n", "")
		decoded, err := base64.StdEncoding.DecodeString(cleaned)
		if err != nil {
			return GitHubImportResult{}, fmt.Errorf("decode README base64: %w", err)
		}
		rawMD = string(decoded)
	}

	return GitHubImportResult{
		Owner:         owner,
		Repo:          repo,
		DefaultBranch: repoMeta.DefaultBranch,
		Description:   strings.TrimSpace(repoMeta.Description),
		Topics:        repoMeta.Topics,
		ReadmeMD:      RewriteRelativeMarkdownLinks(rawMD, owner, repo, repoMeta.DefaultBranch),
	}, nil
}

func fetchGitHubJSON(ctx context.Context, client *http.Client, endpoint, token string, dest any) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return err
	}
	req.Header.Set("Accept", "application/vnd.github+json")
	req.Header.Set("User-Agent", "Personal-Tech-Hub/3.0")
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}

	resp, err := client.Do(req)
	if err != nil {
		return err
	}
	defer func() { _ = resp.Body.Close() }()

	body, err := io.ReadAll(io.LimitReader(resp.Body, 4<<20))
	if err != nil {
		return err
	}
	if resp.StatusCode >= 400 {
		return fmt.Errorf("github API returned status %d", resp.StatusCode)
	}
	return json.Unmarshal(body, dest)
}
