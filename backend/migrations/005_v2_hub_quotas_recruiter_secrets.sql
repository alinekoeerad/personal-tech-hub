CREATE TABLE IF NOT EXISTS recruiter_passes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    label TEXT NOT NULL,
    token_hash TEXT UNIQUE NOT NULL,
    allowed_service_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    max_uses INT NOT NULL DEFAULT 20,
    used_count INT NOT NULL DEFAULT 0,
    expires_at TIMESTAMPTZ,
    is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS service_secrets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_id UUID NOT NULL REFERENCES projects_services(id) ON DELETE CASCADE,
    env_key TEXT NOT NULL,
    encrypted_value TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(service_id, env_key)
);

CREATE TABLE IF NOT EXISTS ai_quotas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_id UUID NOT NULL REFERENCES projects_services(id) ON DELETE CASCADE,
    subject_type TEXT NOT NULL CHECK (subject_type IN ('user', 'recruiter')),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    rpm_limit INT NOT NULL DEFAULT 10,
    daily_request_limit INT NOT NULL DEFAULT 50,
    daily_token_limit INT NOT NULL DEFAULT 100000,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_ai_quotas_unique_subject
    ON ai_quotas (service_id, subject_type, COALESCE(user_id, '00000000-0000-0000-0000-000000000000'::uuid));

CREATE TABLE IF NOT EXISTS ai_usage_daily (
    id BIGSERIAL PRIMARY KEY,
    service_id UUID NOT NULL REFERENCES projects_services(id) ON DELETE CASCADE,
    subject_key TEXT NOT NULL,
    usage_date DATE NOT NULL DEFAULT CURRENT_DATE,
    request_count INT NOT NULL DEFAULT 0,
    token_count BIGINT NOT NULL DEFAULT 0,
    UNIQUE(service_id, subject_key, usage_date)
);
