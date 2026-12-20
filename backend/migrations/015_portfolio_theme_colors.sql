ALTER TABLE portfolio_profile
    ADD COLUMN IF NOT EXISTS theme_colors JSONB NOT NULL DEFAULT '{}'::jsonb;
