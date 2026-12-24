ALTER TABLE portfolio_profile
    ADD COLUMN IF NOT EXISTS resume_fa_pdf_s3_key TEXT NOT NULL DEFAULT '';
