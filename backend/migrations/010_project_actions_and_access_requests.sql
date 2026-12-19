-- 1. Per-project public action buttons (Live URL + Access Request)
ALTER TABLE projects_services
    ADD COLUMN IF NOT EXISTS live_url TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS live_url_label TEXT NOT NULL DEFAULT 'Live Demo',
    ADD COLUMN IF NOT EXISTS allow_access_request BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS access_request_label TEXT NOT NULL DEFAULT 'Request Demo Access';

-- 2. Enable demo access requests on flagship showcase / hosted_app projects
UPDATE projects_services
SET allow_access_request = TRUE,
    access_request_label = 'Request AI Demo',
    updated_at = NOW()
WHERE slug = 'devtwitter-ai'
  AND allow_access_request = FALSE;

UPDATE projects_services
SET type = 'hosted_app',
    allow_access_request = TRUE,
    access_request_label = 'Request Admin Demo',
    updated_at = NOW()
WHERE slug = 'baba-khorram-honey'
  AND allow_access_request = FALSE;

-- 3. Access Requests inbox table linked to Recruiter Passes
CREATE TABLE IF NOT EXISTS access_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_id UUID NOT NULL REFERENCES projects_services(id) ON DELETE CASCADE,
    requester_name TEXT NOT NULL,
    requester_contact TEXT NOT NULL,
    message TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    recruiter_pass_id UUID REFERENCES recruiter_passes(id) ON DELETE SET NULL,
    admin_note TEXT NOT NULL DEFAULT '',
    ip_address TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_access_requests_status_created
    ON access_requests(status, created_at DESC);
