ALTER TABLE portfolio_profile
    ADD COLUMN IF NOT EXISTS bio_direction TEXT NOT NULL DEFAULT 'ltr' CHECK (bio_direction IN ('ltr', 'rtl'));

ALTER TABLE portfolio_entries
    ADD COLUMN IF NOT EXISTS text_direction TEXT NOT NULL DEFAULT 'ltr' CHECK (text_direction IN ('ltr', 'rtl'));

ALTER TABLE projects_services
    ADD COLUMN IF NOT EXISTS text_direction TEXT NOT NULL DEFAULT 'ltr' CHECK (text_direction IN ('ltr', 'rtl'));
