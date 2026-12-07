CREATE TABLE IF NOT EXISTS alert_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    metric_name TEXT UNIQUE NOT NULL,
    threshold_value DOUBLE PRECISION NOT NULL,
    is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    cooldown_minutes INT NOT NULL DEFAULT 15,
    last_triggered_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO alert_rules (metric_name, threshold_value, is_enabled, cooldown_minutes)
VALUES
    ('cpu', 85, TRUE, 15),
    ('ram', 85, TRUE, 15),
    ('disk', 90, TRUE, 30),
    ('service_down', 1, TRUE, 10),
    ('failed_login', 5, TRUE, 15)
ON CONFLICT (metric_name) DO NOTHING;

CREATE TABLE IF NOT EXISTS backup_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    backup_type TEXT NOT NULL,
    status TEXT NOT NULL,
    s3_key TEXT NOT NULL DEFAULT '',
    size_bytes BIGINT NOT NULL DEFAULT 0,
    error_message TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO system_settings (key, value_json, category)
VALUES
    ('telegram_report_interval_minutes', '30'::jsonb, 'telegram'),
    ('audit_retention_days', '180'::jsonb, 'security')
ON CONFLICT (key) DO NOTHING;
