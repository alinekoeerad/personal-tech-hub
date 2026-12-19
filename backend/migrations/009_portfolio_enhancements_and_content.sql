-- 1. Schema enhancements for hero title, profile avatar mime type, and entry images
ALTER TABLE portfolio_profile
    ADD COLUMN IF NOT EXISTS hero_title TEXT NOT NULL DEFAULT 'Building resilient backend infrastructure and agentic AI systems.',
    ADD COLUMN IF NOT EXISTS avatar_mime_type TEXT NOT NULL DEFAULT '';

ALTER TABLE portfolio_entries
    ADD COLUMN IF NOT EXISTS image_s3_key TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS image_mime_type TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS image_caption TEXT NOT NULL DEFAULT '';

-- 2. Fix full_name spelling if still using default
UPDATE portfolio_profile
SET full_name = 'Ali Nekoee Rad',
    updated_at = NOW()
WHERE full_name = 'Ali Nekoeerad';

-- 3. Strip accidental 'Subtitle /' suffix from portfolio_entries titles
UPDATE portfolio_entries
SET title = TRIM(REGEXP_REPLACE(title, '\s*Subtitle\s*/\s*$', '', 'i')),
    updated_at = NOW()
WHERE title ~* 'Subtitle\s*/\s*$';

-- 4. Fix reverse-chronological sort_order for experience and education
UPDATE portfolio_entries
SET sort_order = 10,
    updated_at = NOW()
WHERE entry_type = 'experience' AND title ILIKE '%Freelance%';

UPDATE portfolio_entries
SET sort_order = 20,
    updated_at = NOW()
WHERE entry_type = 'experience' AND (title ILIKE '%Intern%' OR subtitle ILIKE '%Iran Khodro%');

UPDATE portfolio_entries
SET sort_order = 10,
    updated_at = NOW()
WHERE entry_type = 'education' AND title ILIKE 'M.Sc.%';

UPDATE portfolio_entries
SET sort_order = 20,
    updated_at = NOW()
WHERE entry_type = 'education' AND title ILIKE 'B.Sc.%';

-- 5. Enrich LLM Applications Certification with Quera & full score
UPDATE portfolio_entries
SET subtitle = CASE WHEN TRIM(subtitle) = '' THEN 'Quera · Full Score (100%)' ELSE subtitle END,
    description = CASE
        WHEN description NOT ILIKE '%Quera%' THEN
            'Completed an intensive 31-day engineering course on Quera with a full score, focused on designing, evaluating, and deploying real-world Large Language Model applications.'
        ELSE description
    END,
    updated_at = NOW()
WHERE entry_type = 'achievement' AND title ILIKE '%LLM Applications Certification%';

-- 6. Linkify vakilkianersi.ir in experience description
UPDATE portfolio_entries
SET description = REPLACE(description, 'vakilkianersi.ir', '[vakilkianersi.ir](https://vakilkianersi.ir)'),
    updated_at = NOW()
WHERE description LIKE '%vakilkianersi.ir%'
  AND description NOT LIKE '%[vakilkianersi.ir]%';

-- 7. Populate tech_stack for devtwitter-ai if currently empty
UPDATE projects_services
SET tech_stack = '["Python", "LLM", "Multimodal RAG", "Hybrid Search", "Reranking", "Telegram"]'::jsonb,
    updated_at = NOW()
WHERE slug = 'devtwitter-ai'
  AND (tech_stack IS NULL OR tech_stack = '[]'::jsonb);

-- 8. Seed Autonomous RC Car and Baba Khorram Honey Store flagship projects
INSERT INTO projects_services (
    slug, name, description, type, access_mode, show_in_portfolio, github_url, tech_stack
)
VALUES
    (
        'autonomous-rc-car',
        'Autonomous RC Car',
        'Autonomous exploration robot powered by Python, OpenCV, ArUco localization, A* pathfinding, and a real-time C#/.NET WPF control dashboard.',
        'showcase',
        'public',
        TRUE,
        'https://github.com/alinekoeerad/Self-driving-RC-car',
        '["Python", "OpenCV", "A* Pathfinding", "ArUco", "C# / .NET WPF", "Mechatronics"]'::jsonb
    ),
    (
        'baba-khorram-honey',
        'Baba Khorram Honey Store',
        'Full-stack e-commerce web application for Baba Khorram Honey featuring product catalog management, ordering workflows, and backend database architecture.',
        'showcase',
        'public',
        TRUE,
        'https://github.com/alinekoeerad/baba-khorram-honey',
        '["Python", "Django", "PostgreSQL", "HTML & CSS", "Full-Stack"]'::jsonb
    )
ON CONFLICT (slug) DO NOTHING;
