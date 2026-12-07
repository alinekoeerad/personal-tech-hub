CREATE TABLE IF NOT EXISTS portfolio_profile (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name TEXT NOT NULL DEFAULT 'Ali Nekoeerad',
    headline TEXT NOT NULL DEFAULT 'Software & AI Systems Engineer',
    bio_markdown TEXT NOT NULL DEFAULT 'Building resilient backend infrastructure, containerized platforms, and agentic AI systems.',
    avatar_s3_key TEXT NOT NULL DEFAULT '',
    resume_pdf_s3_key TEXT NOT NULL DEFAULT '',
    social_links JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO portfolio_profile (full_name, headline, bio_markdown, social_links)
SELECT
    'Ali Nekoeerad',
    'Software & AI Systems Engineer',
    'Designing resilient Go/Python backend systems, self-hosted container platforms, observability pipelines, and agentic AI workflows.',
    '{"github":"https://github.com/alinekoeerad"}'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM portfolio_profile);

CREATE TABLE IF NOT EXISTS portfolio_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entry_type TEXT NOT NULL CHECK (entry_type IN ('experience', 'education', 'skill', 'achievement')),
    title TEXT NOT NULL,
    subtitle TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    sort_order INT NOT NULL DEFAULT 0,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS project_media (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_id UUID NOT NULL REFERENCES projects_services(id) ON DELETE CASCADE,
    media_type TEXT NOT NULL CHECK (media_type IN ('image', 'video')),
    s3_key TEXT NOT NULL,
    mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
    caption TEXT NOT NULL DEFAULT '',
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
