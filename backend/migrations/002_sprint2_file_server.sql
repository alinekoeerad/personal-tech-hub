CREATE TABLE IF NOT EXISTS files_metadata (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    s3_key TEXT UNIQUE NOT NULL,
    display_name TEXT NOT NULL,
    folder_path TEXT NOT NULL DEFAULT '/',
    size_bytes BIGINT NOT NULL,
    mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
    uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_files_metadata_folder_path ON files_metadata(folder_path);

CREATE TABLE IF NOT EXISTS file_acl (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    file_id UUID NOT NULL REFERENCES files_metadata(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    can_download BOOLEAN NOT NULL DEFAULT TRUE,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(file_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_file_acl_user_id ON file_acl(user_id);
