package portfolio

import "testing"

func TestSortEntries_ExperienceReverseChronological(t *testing.T) {
	entries := []Entry{
		{ID: "intern", EntryType: "experience", Title: "Software Engineering Intern", Subtitle: "Iran Khodro (IKCO) · Jun 2023 – Sep 2023", SortOrder: 0},
		{ID: "old", EntryType: "experience", Title: "Junior Developer", Subtitle: "Acme · 2021 – 2022", SortOrder: 0},
		{ID: "mid", EntryType: "experience", Title: "Backend Engineer", Subtitle: "Startup · 2024 – 2025", SortOrder: 0},
		{ID: "freelance", EntryType: "experience", Title: "Freelance Full-Stack Web Developer", Subtitle: "Self-Employed · Sep 2026 – Present", SortOrder: 99},
	}

	sortEntries(entries)

	want := []string{"freelance", "mid", "intern", "old"}
	for i, id := range want {
		if entries[i].ID != id {
			t.Fatalf("position %d: got %q, want %q (full order: %+v)", i, entries[i].ID, id, entries)
		}
	}
}

func TestSortEntries_EducationReverseChronological(t *testing.T) {
	entries := []Entry{
		{ID: "bsc", EntryType: "education", Title: "B.Sc.", Subtitle: "University of Zanjan · 2020 – 2025", SortOrder: 1},
		{ID: "mid", EntryType: "education", Title: "Bootcamp", Subtitle: "Institute · 2025 – 2026", SortOrder: 1},
		{ID: "msc", EntryType: "education", Title: "M.Sc.", Subtitle: "Kharazmi University · 2026 – Present", SortOrder: 50},
	}

	sortEntries(entries)

	want := []string{"msc", "mid", "bsc"}
	for i, id := range want {
		if entries[i].ID != id {
			t.Fatalf("position %d: got %q, want %q", i, entries[i].ID, id)
		}
	}
}

func TestSortEntries_TwoPresentRolesSortByStartDate(t *testing.T) {
	entries := []Entry{
		{ID: "older-present", EntryType: "experience", Title: "Role A", Subtitle: "Co A · Jan 2024 – Present"},
		{ID: "newer-present", EntryType: "experience", Title: "Role B", Subtitle: "Co B · Sep 2026 – Present"},
	}

	sortEntries(entries)

	if entries[0].ID != "newer-present" || entries[1].ID != "older-present" {
		t.Fatalf("expected newer-present first, got %s then %s", entries[0].ID, entries[1].ID)
	}
}

func TestSortEntries_UndatedAndSkillsFallbackToSortOrder(t *testing.T) {
	entries := []Entry{
		{ID: "exp-undated-2", EntryType: "experience", Title: "Undated 2", Subtitle: "No date", SortOrder: 20},
		{ID: "exp-undated-1", EntryType: "experience", Title: "Undated 1", Subtitle: "Also no date", SortOrder: 10},
		{ID: "exp-dated", EntryType: "experience", Title: "Dated", Subtitle: "2020 – 2021", SortOrder: 99},
		{ID: "skill-2", EntryType: "skill", Title: "Skill B", SortOrder: 20},
		{ID: "skill-1", EntryType: "skill", Title: "Skill A", SortOrder: 10},
	}

	sortEntries(entries)

	want := []string{"exp-dated", "exp-undated-1", "exp-undated-2", "skill-1", "skill-2"}
	for i, id := range want {
		if entries[i].ID != id {
			t.Fatalf("position %d: got %q, want %q", i, entries[i].ID, id)
		}
	}
}

func TestSortEntries_SkillsSortByHeadlineRelevanceWhenSortOrderTied(t *testing.T) {
	headline := "AI & Full-Stack Software Engineer | LLM Applications, RAG & Backend Development"
	entries := []Entry{
		{ID: "tools", EntryType: "skill", Title: "Tools, Mobile & Systems", Description: "Git, Docker, Linux", SortOrder: 0},
		{ID: "db", EntryType: "skill", Title: "Databases", Description: "PostgreSQL, MySQL", SortOrder: 0},
		{ID: "backend", EntryType: "skill", Title: "Backend & Full-Stack Development", Description: "Python, Django, REST APIs", SortOrder: 0},
		{ID: "ai", EntryType: "skill", Title: "AI, LLMs & Computer Vision", Description: "LLM Applications, Multimodal RAG, Agentic AI", SortOrder: 0},
	}

	sortEntriesForProfile(entries, headline)

	if entries[0].ID != "ai" || entries[1].ID != "backend" {
		t.Fatalf("expected [ai, backend] first, got %q then %q", entries[0].ID, entries[1].ID)
	}

	// Explicit sort_order must still take strict precedence over relevance.
	entries[0].SortOrder = 50 // ai pushed down explicitly
	sortEntriesForProfile(entries, headline)
	if entries[len(entries)-1].ID != "ai" {
		t.Fatalf("expected explicit sort_order to take precedence, got last=%q", entries[len(entries)-1].ID)
	}
}
