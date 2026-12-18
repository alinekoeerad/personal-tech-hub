ALTER TABLE projects_services
    ADD COLUMN IF NOT EXISTS content_markdown TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS content_source TEXT NOT NULL DEFAULT 'manual',
    ADD COLUMN IF NOT EXISTS github_synced_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS show_in_portfolio BOOLEAN NOT NULL DEFAULT FALSE;

UPDATE projects_services
SET show_in_portfolio = TRUE
WHERE access_mode = 'public';

