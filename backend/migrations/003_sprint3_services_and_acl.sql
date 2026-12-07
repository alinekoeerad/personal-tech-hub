CREATE TABLE IF NOT EXISTS projects_services (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    type TEXT NOT NULL CHECK (type IN ('showcase', 'hosted_app')),
    access_mode TEXT NOT NULL CHECK (access_mode IN ('public', 'recruiter', 'specific_users', 'private')),
    internal_url TEXT NOT NULL DEFAULT '',
    public_host_or_path TEXT NOT NULL DEFAULT '',
    container_name TEXT NOT NULL DEFAULT '',
    maintenance_mode BOOLEAN NOT NULL DEFAULT FALSE,
    tech_stack JSONB NOT NULL DEFAULT '[]'::jsonb,
    github_url TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS service_acl (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_id UUID NOT NULL REFERENCES projects_services(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    permission TEXT NOT NULL DEFAULT 'execute' CHECK (permission IN ('view', 'execute')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(service_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_service_acl_user_id ON service_acl(user_id);
