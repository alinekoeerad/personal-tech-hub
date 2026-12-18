package portfolio

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestParseGitHubRepo(t *testing.T) {
	owner, repo, err := ParseGitHubRepo("https://github.com/alinekoeerad/devtwitter-ai.git/")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if owner != "alinekoeerad" || repo != "devtwitter-ai" {
		t.Fatalf("got %s/%s", owner, repo)
	}

	if _, _, err := ParseGitHubRepo("https://gitlab.com/user/repo"); err == nil {
		t.Fatal("expected error for non-github host")
	}
}

func TestRewriteRelativeMarkdownLinks(t *testing.T) {
	in := "# Demo\n![Arch](./docs/arch.png)\n![Ext](https://example.com/a.png)\n![Root](/img/logo.svg)\n" +
		`<img src="docs/assets/devtwitter-logo.jpg" width="130" />` + "\n" +
		`<a href="README.fa.md">Persian</a>` + "\n" +
		`[PRD](docs/PRD.md)`
	out := RewriteRelativeMarkdownLinks(in, "alice", "rag-bot", "main")

	for _, want := range []string{
		"![Arch](https://raw.githubusercontent.com/alice/rag-bot/main/docs/arch.png)",
		"![Ext](https://example.com/a.png)",
		"![Root](https://raw.githubusercontent.com/alice/rag-bot/main/img/logo.svg)",
		`src="https://raw.githubusercontent.com/alice/rag-bot/main/docs/assets/devtwitter-logo.jpg"`,
		`href="https://github.com/alice/rag-bot/blob/main/README.fa.md"`,
		"[PRD](https://github.com/alice/rag-bot/blob/main/docs/PRD.md)",
	} {
		if !strings.Contains(out, want) {
			t.Fatalf("expected %q in output, got:\n%s", want, out)
		}
	}
}

func TestFetchGitHubRepoReadme(t *testing.T) {
	readmePlain := "# RAG Engine\n\n![Diagram](./assets/flow.png)"
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		switch r.URL.Path {
		case "/repos/alice/rag-engine":
			_ = json.NewEncoder(w).Encode(map[string]any{
				"description":    "Hybrid RAG system",
				"default_branch": "main",
				"topics":         []string{"python", "qdrant", "rag"},
			})
		case "/repos/alice/rag-engine/readme":
			_ = json.NewEncoder(w).Encode(map[string]any{
				"encoding": "base64",
				"content":  base64.StdEncoding.EncodeToString([]byte(readmePlain)),
			})
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer srv.Close()

	res, err := FetchGitHubRepoReadme(context.Background(), srv.URL, "https://github.com/alice/rag-engine", "")
	if err != nil {
		t.Fatalf("FetchGitHubRepoReadme failed: %v", err)
	}
	if res.Description != "Hybrid RAG system" {
		t.Fatalf("unexpected description: %q", res.Description)
	}
	if len(res.Topics) != 3 || res.Topics[1] != "qdrant" {
		t.Fatalf("unexpected topics: %v", res.Topics)
	}
	if !strings.Contains(res.ReadmeMD, "https://raw.githubusercontent.com/alice/rag-engine/main/assets/flow.png") {
		t.Fatalf("expected rewritten image URL in README, got:\n%s", res.ReadmeMD)
	}
}
