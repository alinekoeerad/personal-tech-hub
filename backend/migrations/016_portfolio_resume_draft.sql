ALTER TABLE portfolio_profile
    ADD COLUMN IF NOT EXISTS resume_data JSONB NOT NULL DEFAULT '{}'::jsonb;
