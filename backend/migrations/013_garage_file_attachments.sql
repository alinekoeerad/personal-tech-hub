-- Extend garage_media to support arbitrary downloadable file attachments (.circ, .zip, .pdf, etc.)
ALTER TABLE garage_media
    DROP CONSTRAINT IF EXISTS garage_media_media_type_check;

ALTER TABLE garage_media
    ADD CONSTRAINT garage_media_media_type_check
    CHECK (media_type IN ('image', 'video', 'file'));

ALTER TABLE garage_media
    ADD COLUMN IF NOT EXISTS filename TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS size_bytes BIGINT NOT NULL DEFAULT 0;
