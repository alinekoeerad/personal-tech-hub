--
-- PostgreSQL database dump
--

\restrict A2bbwgzNkIkgjlyBZvUgjBbe2g5T7yZXvb19M3WbHoGp3a3GazC06nroGEGQF3K

-- Dumped from database version 16.16
-- Dumped by pg_dump version 16.16

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

ALTER TABLE IF EXISTS ONLY public.user_sessions DROP CONSTRAINT IF EXISTS user_sessions_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.user_recovery_codes DROP CONSTRAINT IF EXISTS user_recovery_codes_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.service_secrets DROP CONSTRAINT IF EXISTS service_secrets_service_id_fkey;
ALTER TABLE IF EXISTS ONLY public.service_acl DROP CONSTRAINT IF EXISTS service_acl_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.service_acl DROP CONSTRAINT IF EXISTS service_acl_service_id_fkey;
ALTER TABLE IF EXISTS ONLY public.project_media DROP CONSTRAINT IF EXISTS project_media_service_id_fkey;
ALTER TABLE IF EXISTS ONLY public.garage_media DROP CONSTRAINT IF EXISTS garage_media_post_id_fkey;
ALTER TABLE IF EXISTS ONLY public.files_metadata DROP CONSTRAINT IF EXISTS files_metadata_uploaded_by_fkey;
ALTER TABLE IF EXISTS ONLY public.file_acl DROP CONSTRAINT IF EXISTS file_acl_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.file_acl DROP CONSTRAINT IF EXISTS file_acl_file_id_fkey;
ALTER TABLE IF EXISTS ONLY public.audit_logs DROP CONSTRAINT IF EXISTS audit_logs_actor_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.ai_usage_daily DROP CONSTRAINT IF EXISTS ai_usage_daily_service_id_fkey;
ALTER TABLE IF EXISTS ONLY public.ai_quotas DROP CONSTRAINT IF EXISTS ai_quotas_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.ai_quotas DROP CONSTRAINT IF EXISTS ai_quotas_service_id_fkey;
ALTER TABLE IF EXISTS ONLY public.access_requests DROP CONSTRAINT IF EXISTS access_requests_service_id_fkey;
ALTER TABLE IF EXISTS ONLY public.access_requests DROP CONSTRAINT IF EXISTS access_requests_recruiter_pass_id_fkey;
DROP INDEX IF EXISTS public.idx_user_sessions_user_id;
DROP INDEX IF EXISTS public.idx_user_sessions_expires_at;
DROP INDEX IF EXISTS public.idx_service_acl_user_id;
DROP INDEX IF EXISTS public.idx_garage_posts_public_order;
DROP INDEX IF EXISTS public.idx_garage_media_post_id;
DROP INDEX IF EXISTS public.idx_files_metadata_folder_path;
DROP INDEX IF EXISTS public.idx_file_acl_user_id;
DROP INDEX IF EXISTS public.idx_audit_logs_created_at;
DROP INDEX IF EXISTS public.idx_ai_quotas_unique_subject;
DROP INDEX IF EXISTS public.idx_access_requests_status_created;
ALTER TABLE IF EXISTS ONLY public.users DROP CONSTRAINT IF EXISTS users_pkey;
ALTER TABLE IF EXISTS ONLY public.users DROP CONSTRAINT IF EXISTS users_email_key;
ALTER TABLE IF EXISTS ONLY public.user_sessions DROP CONSTRAINT IF EXISTS user_sessions_token_hash_key;
ALTER TABLE IF EXISTS ONLY public.user_sessions DROP CONSTRAINT IF EXISTS user_sessions_pkey;
ALTER TABLE IF EXISTS ONLY public.user_recovery_codes DROP CONSTRAINT IF EXISTS user_recovery_codes_pkey;
ALTER TABLE IF EXISTS ONLY public.user_recovery_codes DROP CONSTRAINT IF EXISTS user_recovery_codes_code_hash_key;
ALTER TABLE IF EXISTS ONLY public.system_settings DROP CONSTRAINT IF EXISTS system_settings_pkey;
ALTER TABLE IF EXISTS ONLY public.service_secrets DROP CONSTRAINT IF EXISTS service_secrets_service_id_env_key_key;
ALTER TABLE IF EXISTS ONLY public.service_secrets DROP CONSTRAINT IF EXISTS service_secrets_pkey;
ALTER TABLE IF EXISTS ONLY public.service_acl DROP CONSTRAINT IF EXISTS service_acl_service_id_user_id_key;
ALTER TABLE IF EXISTS ONLY public.service_acl DROP CONSTRAINT IF EXISTS service_acl_pkey;
ALTER TABLE IF EXISTS ONLY public.schema_migrations DROP CONSTRAINT IF EXISTS schema_migrations_pkey;
ALTER TABLE IF EXISTS ONLY public.recruiter_passes DROP CONSTRAINT IF EXISTS recruiter_passes_token_hash_key;
ALTER TABLE IF EXISTS ONLY public.recruiter_passes DROP CONSTRAINT IF EXISTS recruiter_passes_pkey;
ALTER TABLE IF EXISTS ONLY public.projects_services DROP CONSTRAINT IF EXISTS projects_services_slug_key;
ALTER TABLE IF EXISTS ONLY public.projects_services DROP CONSTRAINT IF EXISTS projects_services_pkey;
ALTER TABLE IF EXISTS ONLY public.project_media DROP CONSTRAINT IF EXISTS project_media_pkey;
ALTER TABLE IF EXISTS ONLY public.portfolio_profile DROP CONSTRAINT IF EXISTS portfolio_profile_pkey;
ALTER TABLE IF EXISTS ONLY public.portfolio_entries DROP CONSTRAINT IF EXISTS portfolio_entries_pkey;
ALTER TABLE IF EXISTS ONLY public.garage_posts DROP CONSTRAINT IF EXISTS garage_posts_slug_key;
ALTER TABLE IF EXISTS ONLY public.garage_posts DROP CONSTRAINT IF EXISTS garage_posts_pkey;
ALTER TABLE IF EXISTS ONLY public.garage_media DROP CONSTRAINT IF EXISTS garage_media_pkey;
ALTER TABLE IF EXISTS ONLY public.files_metadata DROP CONSTRAINT IF EXISTS files_metadata_s3_key_key;
ALTER TABLE IF EXISTS ONLY public.files_metadata DROP CONSTRAINT IF EXISTS files_metadata_pkey;
ALTER TABLE IF EXISTS ONLY public.file_acl DROP CONSTRAINT IF EXISTS file_acl_pkey;
ALTER TABLE IF EXISTS ONLY public.file_acl DROP CONSTRAINT IF EXISTS file_acl_file_id_user_id_key;
ALTER TABLE IF EXISTS ONLY public.backup_runs DROP CONSTRAINT IF EXISTS backup_runs_pkey;
ALTER TABLE IF EXISTS ONLY public.audit_logs DROP CONSTRAINT IF EXISTS audit_logs_pkey;
ALTER TABLE IF EXISTS ONLY public.alert_rules DROP CONSTRAINT IF EXISTS alert_rules_pkey;
ALTER TABLE IF EXISTS ONLY public.alert_rules DROP CONSTRAINT IF EXISTS alert_rules_metric_name_key;
ALTER TABLE IF EXISTS ONLY public.ai_usage_daily DROP CONSTRAINT IF EXISTS ai_usage_daily_service_id_subject_key_usage_date_key;
ALTER TABLE IF EXISTS ONLY public.ai_usage_daily DROP CONSTRAINT IF EXISTS ai_usage_daily_pkey;
ALTER TABLE IF EXISTS ONLY public.ai_quotas DROP CONSTRAINT IF EXISTS ai_quotas_pkey;
ALTER TABLE IF EXISTS ONLY public.access_requests DROP CONSTRAINT IF EXISTS access_requests_pkey;
ALTER TABLE IF EXISTS public.audit_logs ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.ai_usage_daily ALTER COLUMN id DROP DEFAULT;
DROP TABLE IF EXISTS public.users;
DROP TABLE IF EXISTS public.user_sessions;
DROP TABLE IF EXISTS public.user_recovery_codes;
DROP TABLE IF EXISTS public.system_settings;
DROP TABLE IF EXISTS public.service_secrets;
DROP TABLE IF EXISTS public.service_acl;
DROP TABLE IF EXISTS public.schema_migrations;
DROP TABLE IF EXISTS public.recruiter_passes;
DROP TABLE IF EXISTS public.projects_services;
DROP TABLE IF EXISTS public.project_media;
DROP TABLE IF EXISTS public.portfolio_profile;
DROP TABLE IF EXISTS public.portfolio_entries;
DROP TABLE IF EXISTS public.garage_posts;
DROP TABLE IF EXISTS public.garage_media;
DROP TABLE IF EXISTS public.files_metadata;
DROP TABLE IF EXISTS public.file_acl;
DROP TABLE IF EXISTS public.backup_runs;
DROP SEQUENCE IF EXISTS public.audit_logs_id_seq;
DROP TABLE IF EXISTS public.audit_logs;
DROP TABLE IF EXISTS public.alert_rules;
DROP SEQUENCE IF EXISTS public.ai_usage_daily_id_seq;
DROP TABLE IF EXISTS public.ai_usage_daily;
DROP TABLE IF EXISTS public.ai_quotas;
DROP TABLE IF EXISTS public.access_requests;
DROP EXTENSION IF EXISTS pgcrypto;
--
-- Name: pgcrypto; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;


--
-- Name: EXTENSION pgcrypto; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION pgcrypto IS 'cryptographic functions';


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: access_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.access_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    service_id uuid NOT NULL,
    requester_name text NOT NULL,
    requester_contact text NOT NULL,
    message text DEFAULT ''::text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    recruiter_pass_id uuid,
    admin_note text DEFAULT ''::text NOT NULL,
    ip_address text DEFAULT ''::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT access_requests_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text])))
);


--
-- Name: ai_quotas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_quotas (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    service_id uuid NOT NULL,
    subject_type text NOT NULL,
    user_id uuid,
    rpm_limit integer DEFAULT 10 NOT NULL,
    daily_request_limit integer DEFAULT 50 NOT NULL,
    daily_token_limit integer DEFAULT 100000 NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ai_quotas_subject_type_check CHECK ((subject_type = ANY (ARRAY['user'::text, 'recruiter'::text])))
);


--
-- Name: ai_usage_daily; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_usage_daily (
    id bigint NOT NULL,
    service_id uuid NOT NULL,
    subject_key text NOT NULL,
    usage_date date DEFAULT CURRENT_DATE NOT NULL,
    request_count integer DEFAULT 0 NOT NULL,
    token_count bigint DEFAULT 0 NOT NULL
);


--
-- Name: ai_usage_daily_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.ai_usage_daily_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: ai_usage_daily_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.ai_usage_daily_id_seq OWNED BY public.ai_usage_daily.id;


--
-- Name: alert_rules; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.alert_rules (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    metric_name text NOT NULL,
    threshold_value double precision NOT NULL,
    is_enabled boolean DEFAULT true NOT NULL,
    cooldown_minutes integer DEFAULT 15 NOT NULL,
    last_triggered_at timestamp with time zone,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: audit_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.audit_logs (
    id bigint NOT NULL,
    actor_user_id uuid,
    actor_type text NOT NULL,
    action text NOT NULL,
    target_type text DEFAULT ''::text NOT NULL,
    target_id text DEFAULT ''::text NOT NULL,
    ip_address text DEFAULT ''::text NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: audit_logs_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.audit_logs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: audit_logs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.audit_logs_id_seq OWNED BY public.audit_logs.id;


--
-- Name: backup_runs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.backup_runs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    backup_type text NOT NULL,
    status text NOT NULL,
    s3_key text DEFAULT ''::text NOT NULL,
    size_bytes bigint DEFAULT 0 NOT NULL,
    error_message text DEFAULT ''::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    offsite_status text DEFAULT 'disabled'::text NOT NULL,
    offsite_error text DEFAULT ''::text NOT NULL
);


--
-- Name: file_acl; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.file_acl (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    file_id uuid NOT NULL,
    user_id uuid NOT NULL,
    can_download boolean DEFAULT true NOT NULL,
    expires_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: files_metadata; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.files_metadata (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    s3_key text NOT NULL,
    display_name text NOT NULL,
    folder_path text DEFAULT '/'::text NOT NULL,
    size_bytes bigint NOT NULL,
    mime_type text DEFAULT 'application/octet-stream'::text NOT NULL,
    uploaded_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: garage_media; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.garage_media (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    post_id uuid NOT NULL,
    media_type text NOT NULL,
    s3_key text NOT NULL,
    mime_type text DEFAULT 'application/octet-stream'::text NOT NULL,
    caption text DEFAULT ''::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    filename text DEFAULT ''::text NOT NULL,
    size_bytes bigint DEFAULT 0 NOT NULL,
    CONSTRAINT garage_media_media_type_check CHECK ((media_type = ANY (ARRAY['image'::text, 'video'::text, 'file'::text])))
);


--
-- Name: garage_posts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.garage_posts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug text NOT NULL,
    title text NOT NULL,
    summary text DEFAULT ''::text NOT NULL,
    content_markdown text DEFAULT ''::text NOT NULL,
    language text DEFAULT 'en'::text NOT NULL,
    tags jsonb DEFAULT '[]'::jsonb NOT NULL,
    github_url text DEFAULT ''::text NOT NULL,
    live_url text DEFAULT ''::text NOT NULL,
    cover_s3_key text DEFAULT ''::text NOT NULL,
    cover_mime_type text DEFAULT ''::text NOT NULL,
    is_published boolean DEFAULT false NOT NULL,
    is_pinned boolean DEFAULT false NOT NULL,
    view_count bigint DEFAULT 0 NOT NULL,
    published_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT garage_posts_language_check CHECK ((language = ANY (ARRAY['en'::text, 'fa'::text])))
);


--
-- Name: portfolio_entries; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.portfolio_entries (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    entry_type text NOT NULL,
    title text NOT NULL,
    subtitle text DEFAULT ''::text NOT NULL,
    description text DEFAULT ''::text NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    image_s3_key text DEFAULT ''::text NOT NULL,
    image_mime_type text DEFAULT ''::text NOT NULL,
    image_caption text DEFAULT ''::text NOT NULL,
    text_direction text DEFAULT 'ltr'::text NOT NULL,
    CONSTRAINT portfolio_entries_entry_type_check CHECK ((entry_type = ANY (ARRAY['experience'::text, 'education'::text, 'skill'::text, 'achievement'::text]))),
    CONSTRAINT portfolio_entries_text_direction_check CHECK ((text_direction = ANY (ARRAY['ltr'::text, 'rtl'::text])))
);


--
-- Name: portfolio_profile; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.portfolio_profile (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    full_name text DEFAULT 'Ali Nekoeerad'::text NOT NULL,
    headline text DEFAULT 'Software & AI Systems Engineer'::text NOT NULL,
    bio_markdown text DEFAULT 'Building resilient backend infrastructure, containerized platforms, and agentic AI systems.'::text NOT NULL,
    avatar_s3_key text DEFAULT ''::text NOT NULL,
    resume_pdf_s3_key text DEFAULT ''::text NOT NULL,
    social_links jsonb DEFAULT '{}'::jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    hero_title text DEFAULT 'Building resilient backend infrastructure and agentic AI systems.'::text NOT NULL,
    avatar_mime_type text DEFAULT ''::text NOT NULL,
    logo_s3_key text DEFAULT ''::text NOT NULL,
    logo_mime_type text DEFAULT ''::text NOT NULL,
    bio_direction text DEFAULT 'ltr'::text NOT NULL,
    theme_colors jsonb DEFAULT '{}'::jsonb NOT NULL,
    CONSTRAINT portfolio_profile_bio_direction_check CHECK ((bio_direction = ANY (ARRAY['ltr'::text, 'rtl'::text])))
);


--
-- Name: project_media; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.project_media (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    service_id uuid NOT NULL,
    media_type text NOT NULL,
    s3_key text NOT NULL,
    mime_type text DEFAULT 'application/octet-stream'::text NOT NULL,
    caption text DEFAULT ''::text NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT project_media_media_type_check CHECK ((media_type = ANY (ARRAY['image'::text, 'video'::text])))
);


--
-- Name: projects_services; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.projects_services (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug text NOT NULL,
    name text NOT NULL,
    description text DEFAULT ''::text NOT NULL,
    type text NOT NULL,
    access_mode text NOT NULL,
    internal_url text DEFAULT ''::text NOT NULL,
    public_host_or_path text DEFAULT ''::text NOT NULL,
    container_name text DEFAULT ''::text NOT NULL,
    maintenance_mode boolean DEFAULT false NOT NULL,
    tech_stack jsonb DEFAULT '[]'::jsonb NOT NULL,
    github_url text DEFAULT ''::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    content_markdown text DEFAULT ''::text NOT NULL,
    content_source text DEFAULT 'manual'::text NOT NULL,
    github_synced_at timestamp with time zone,
    show_in_portfolio boolean DEFAULT false NOT NULL,
    live_url text DEFAULT ''::text NOT NULL,
    live_url_label text DEFAULT 'Live Demo'::text NOT NULL,
    allow_access_request boolean DEFAULT false NOT NULL,
    access_request_label text DEFAULT 'Request Demo Access'::text NOT NULL,
    is_featured boolean DEFAULT true NOT NULL,
    text_direction text DEFAULT 'ltr'::text NOT NULL,
    CONSTRAINT projects_services_access_mode_check CHECK ((access_mode = ANY (ARRAY['public'::text, 'recruiter'::text, 'specific_users'::text, 'private'::text]))),
    CONSTRAINT projects_services_text_direction_check CHECK ((text_direction = ANY (ARRAY['ltr'::text, 'rtl'::text]))),
    CONSTRAINT projects_services_type_check CHECK ((type = ANY (ARRAY['showcase'::text, 'hosted_app'::text])))
);


--
-- Name: recruiter_passes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.recruiter_passes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    label text NOT NULL,
    token_hash text NOT NULL,
    allowed_service_ids jsonb DEFAULT '[]'::jsonb NOT NULL,
    max_uses integer DEFAULT 20 NOT NULL,
    used_count integer DEFAULT 0 NOT NULL,
    expires_at timestamp with time zone,
    is_revoked boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: schema_migrations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.schema_migrations (
    version text NOT NULL,
    applied_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: service_acl; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.service_acl (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    service_id uuid NOT NULL,
    user_id uuid NOT NULL,
    permission text DEFAULT 'execute'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT service_acl_permission_check CHECK ((permission = ANY (ARRAY['view'::text, 'execute'::text])))
);


--
-- Name: service_secrets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.service_secrets (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    service_id uuid NOT NULL,
    env_key text NOT NULL,
    encrypted_value text NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: system_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.system_settings (
    key text NOT NULL,
    value_json jsonb NOT NULL,
    category text NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: user_recovery_codes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_recovery_codes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    code_hash text NOT NULL,
    is_used boolean DEFAULT false NOT NULL,
    used_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: user_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    token_hash text NOT NULL,
    ip_address text DEFAULT ''::text NOT NULL,
    user_agent text DEFAULT ''::text NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    is_revoked boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email text NOT NULL,
    password_hash text NOT NULL,
    role text NOT NULL,
    totp_secret_enc text,
    totp_enabled boolean DEFAULT false NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT users_role_check CHECK ((role = ANY (ARRAY['admin'::text, 'user'::text])))
);


--
-- Name: ai_usage_daily id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_usage_daily ALTER COLUMN id SET DEFAULT nextval('public.ai_usage_daily_id_seq'::regclass);


--
-- Name: audit_logs id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs ALTER COLUMN id SET DEFAULT nextval('public.audit_logs_id_seq'::regclass);


--
-- Data for Name: access_requests; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.access_requests (id, service_id, requester_name, requester_contact, message, status, recruiter_pass_id, admin_note, ip_address, created_at, updated_at) FROM stdin;
ebc19f73-b227-4c4a-a03f-731163cf7881	f0c264ba-c93c-43c1-810d-a5a157e06b91	tet	@alinr_2002	ahhh	approved	9ce5ad6e-76fb-44e7-b3c1-1dd66045ced8		172.21.0.1	2026-12-19 21:14:36.296364+00	2026-12-19 21:14:52.660056+00
\.


--
-- Data for Name: ai_quotas; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.ai_quotas (id, service_id, subject_type, user_id, rpm_limit, daily_request_limit, daily_token_limit, updated_at) FROM stdin;
6141cb1e-5f9a-4821-8fb2-cc3e5b898365	66c328b8-2f8e-4136-b76e-b71d271410a4	recruiter	\N	10	50	100000	2026-12-07 20:07:50.025274+00
\.


--
-- Data for Name: ai_usage_daily; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.ai_usage_daily (id, service_id, subject_key, usage_date, request_count, token_count) FROM stdin;
\.


--
-- Data for Name: alert_rules; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.alert_rules (id, metric_name, threshold_value, is_enabled, cooldown_minutes, last_triggered_at, updated_at) FROM stdin;
5cc0261f-2979-4db9-a73d-4ef5be01aed5	ram	85	t	15	\N	2026-12-07 19:12:45.891202+00
d6b247f2-514f-4b31-91a8-8afe37b60f14	disk	90	t	30	\N	2026-12-07 19:12:45.891202+00
dec34adf-5b17-479d-9f34-8a1b14eb07df	failed_login	5	t	15	\N	2026-12-07 19:12:45.891202+00
d42d0c00-18ec-4b32-9c9e-1567689277ce	cpu	85	t	15	2026-12-19 12:36:15.577044+00	2026-12-07 19:43:57.033882+00
3cc7aa32-e435-4d4d-b6ab-45d0a3ac9a37	service_down	1	t	10	2026-12-20 12:54:51.785974+00	2026-12-07 19:12:45.891202+00
\.


--
-- Data for Name: audit_logs; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.audit_logs (id, actor_user_id, actor_type, action, target_type, target_id, ip_address, metadata, created_at) FROM stdin;
1	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	LOGIN_FAILED			172.21.0.1	{}	2026-12-07 18:10:26.353367+00
2	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	LOGIN_FAILED			172.21.0.1	{}	2026-12-07 18:10:35.516166+00
3	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	LOGIN_FAILED			172.21.0.1	{}	2026-12-07 18:10:37.141719+00
4	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	LOGIN_FAILED			172.21.0.1	{}	2026-12-07 18:10:39.856863+00
5	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	LOGIN_FAILED			172.21.0.1	{}	2026-12-07 18:10:47.799035+00
6	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	LOGIN_FAILED			172.21.0.1	{}	2026-12-07 18:10:49.750127+00
7	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	ADMIN_2FA_ENABLED			172.21.0.1	{}	2026-12-07 18:29:36.775991+00
8	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	USER_CREATED	user	1b42f14a-f120-4880-a5fc-6f95eed79c73	172.21.0.1	{"email": "client@companey"}	2026-12-07 18:31:28.630403+00
9	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	ADMIN_REVOKED_USER_SESSIONS	user	1b42f14a-f120-4880-a5fc-6f95eed79c73	172.21.0.1	{}	2026-12-07 18:32:20.997802+00
10	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	ADMIN_REVOKED_USER_SESSIONS	user	1b42f14a-f120-4880-a5fc-6f95eed79c73	172.21.0.1	{}	2026-12-07 18:32:22.286454+00
11	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	USER_UPDATED	user	1b42f14a-f120-4880-a5fc-6f95eed79c73	172.21.0.1	{}	2026-12-07 18:32:24.887812+00
12	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	USER_UPDATED	user	1b42f14a-f120-4880-a5fc-6f95eed79c73	172.21.0.1	{}	2026-12-07 18:32:27.040981+00
13	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	USER_UPDATED	user	1b42f14a-f120-4880-a5fc-6f95eed79c73	172.21.0.1	{}	2026-12-07 18:32:27.795533+00
14	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	FILE_UPLOADED	file	4f165d4c-70e6-4652-9836-f36e14d99a2e	172.21.0.1	{"name": "acacia.jpg", "size": 44184}	2026-12-07 18:41:32.563425+00
15	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	FILE_DOWNLOADED	file	4f165d4c-70e6-4652-9836-f36e14d99a2e	172.21.0.1	{"name": "acacia.jpg"}	2026-12-07 18:41:42.591926+00
16	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	FILE_DELETED	file	4f165d4c-70e6-4652-9836-f36e14d99a2e	172.21.0.1	{"name": "acacia.jpg"}	2026-12-07 18:41:59.132558+00
17	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	FILE_UPLOADED	file	439d4045-f328-41f8-9851-de3786faba6f	172.21.0.1	{"name": "acacia.jpg", "size": 44184}	2026-12-07 18:42:15.084158+00
18	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	FILE_DELETED	file	439d4045-f328-41f8-9851-de3786faba6f	172.21.0.1	{"name": "acacia.jpg"}	2026-12-07 18:42:41.045281+00
19	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	FILE_UPLOADED	file	90f05a11-43a1-4063-bc28-9aea4ea01192	172.21.0.1	{"name": "echinops.jpg", "size": 97483}	2026-12-07 18:44:02.07873+00
20	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	FILE_ACL_GRANTED	file	90f05a11-43a1-4063-bc28-9aea4ea01192	172.21.0.1	{"granted_user_id": "1b42f14a-f120-4880-a5fc-6f95eed79c73"}	2026-12-07 18:44:06.794201+00
21	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	FILE_UPLOADED	file	b576121e-1236-4ff8-a2dc-372d724383e6	172.21.0.1	{"name": "pollen.jpg", "size": 239768}	2026-12-07 18:44:21.490542+00
22	\N	anonymous	LOGIN_FAILED			172.21.0.1	{"email": "client@companey"}	2026-12-07 18:44:36.774808+00
23	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	ADMIN_REVOKED_USER_SESSIONS	user	1b42f14a-f120-4880-a5fc-6f95eed79c73	172.21.0.1	{}	2026-12-07 18:44:46.974102+00
24	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	USER_UPDATED	user	1b42f14a-f120-4880-a5fc-6f95eed79c73	172.21.0.1	{}	2026-12-07 18:44:49.375108+00
25	1b42f14a-f120-4880-a5fc-6f95eed79c73	user	LOGIN_SUCCESS			172.21.0.1	{}	2026-12-07 18:44:53.344818+00
26	1b42f14a-f120-4880-a5fc-6f95eed79c73	user	FILE_DOWNLOADED	file	90f05a11-43a1-4063-bc28-9aea4ea01192	172.21.0.1	{"name": "echinops.jpg"}	2026-12-07 18:44:56.31993+00
27	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	SERVICE_CREATED	service	11e0f290-eb50-4c3c-85c5-181636e7874b	172.21.0.1	{"slug": "grafana-monitoring", "container": "pth-grafana"}	2026-12-07 19:00:19.986279+00
28	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	SERVICE_UPDATED	service	11e0f290-eb50-4c3c-85c5-181636e7874b	172.21.0.1	{}	2026-12-07 19:00:44.611928+00
29	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	SERVICE_UPDATED	service	11e0f290-eb50-4c3c-85c5-181636e7874b	172.21.0.1	{}	2026-12-07 19:00:54.173121+00
30	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	SERVICE_CREATED	service	5b9a7d29-9975-4f7c-8056-5ca65691a926	172.21.0.1	{"slug": "silo-s3-storage", "container": "pth-minio"}	2026-12-07 19:01:53.202227+00
31	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	SERVICE_CREATED	service	8f67586f-a696-4f91-b267-34aa677be07b	172.21.0.1	{"slug": "ai-load-tester", "container": ""}	2026-12-07 19:02:45.985223+00
32	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	ALERT_RULE_UPDATED	alert_rule	cpu	172.21.0.1	{}	2026-12-07 19:43:56.116749+00
33	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	ALERT_RULE_UPDATED	alert_rule	cpu	172.21.0.1	{}	2026-12-07 19:43:57.048967+00
34	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	RECRUITER_PASS_CREATED	recruiter_pass	24c2f5d2-c87e-46e5-931b-4b52e84028a6	172.21.0.1	{"label": "Resume-2026"}	2026-12-07 20:04:33.818764+00
35	\N	recruiter	RECRUITER_PASS_USED	recruiter_pass	24c2f5d2-c87e-46e5-931b-4b52e84028a6	172.21.0.1	{"label": "Resume-2026"}	2026-12-07 20:04:56.050569+00
36	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	ADMIN_2FA_VERIFIED			172.21.0.1	{}	2026-12-07 20:05:58.149717+00
37	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	SERVICE_CREATED	service	66c328b8-2f8e-4136-b76e-b71d271410a4	172.21.0.1	{"slug": "ai-agent-demo", "container": ""}	2026-12-07 20:07:29.677391+00
38	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	SERVICE_ACL_GRANTED	service	66c328b8-2f8e-4136-b76e-b71d271410a4	172.21.0.1	{"granted_user_id": "1b42f14a-f120-4880-a5fc-6f95eed79c73"}	2026-12-07 20:07:43.952859+00
39	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	AI_QUOTA_UPDATED	service	66c328b8-2f8e-4136-b76e-b71d271410a4	172.21.0.1	{"daily_limit": 50, "subject_type": "recruiter"}	2026-12-07 20:07:50.069857+00
40	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	SERVICE_UPDATED	service	66c328b8-2f8e-4136-b76e-b71d271410a4	172.21.0.1	{}	2026-12-07 20:08:10.591884+00
41	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	SERVICE_UPDATED	service	66c328b8-2f8e-4136-b76e-b71d271410a4	172.21.0.1	{}	2026-12-07 20:08:12.438284+00
42	\N	recruiter	RECRUITER_PASS_USED	recruiter_pass	24c2f5d2-c87e-46e5-931b-4b52e84028a6	172.21.0.1	{"label": "Resume-2026"}	2026-12-07 20:08:59.880424+00
43	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PORTFOLIO_PROFILE_UPDATED			172.19.0.1	{}	2026-12-07 20:29:39.64692+00
44	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.19.0.1	{}	2026-12-07 21:06:20.02408+00
45	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.19.0.1	{}	2026-12-07 21:09:35.099184+00
46	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.19.0.1	{}	2026-12-07 21:12:29.932957+00
47	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.19.0.1	{}	2026-12-07 21:12:30.358307+00
48	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.19.0.1	{}	2026-12-07 21:12:30.441151+00
49	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.19.0.1	{}	2026-12-07 21:12:30.589068+00
50	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.19.0.1	{}	2026-12-07 21:12:30.833059+00
51	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.19.0.1	{}	2026-12-07 21:12:30.986644+00
52	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.19.0.1	{}	2026-12-07 21:12:31.146826+00
53	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.19.0.1	{}	2026-12-07 21:12:31.364547+00
54	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.19.0.1	{}	2026-12-07 21:12:31.512553+00
55	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.19.0.1	{}	2026-12-07 21:12:31.643781+00
56	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.19.0.1	{}	2026-12-07 21:12:31.820079+00
57	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.19.0.1	{}	2026-12-07 21:12:31.857617+00
58	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.19.0.1	{}	2026-12-07 21:12:32.09322+00
59	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.19.0.1	{}	2026-12-07 21:12:32.283444+00
60	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.19.0.1	{}	2026-12-07 21:12:32.530569+00
61	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.19.0.1	{}	2026-12-07 21:12:32.716716+00
62	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	CONTAINER_ACTION	service	11e0f290-eb50-4c3c-85c5-181636e7874b	172.19.0.1	{"action": "start", "container": "pth-grafana"}	2026-12-07 21:14:15.184125+00
63	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	SERVICE_UPDATED	service	11e0f290-eb50-4c3c-85c5-181636e7874b	172.19.0.1	{}	2026-12-07 21:14:28.844773+00
64	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	CONTAINER_ACTION	service	11e0f290-eb50-4c3c-85c5-181636e7874b	172.19.0.1	{"action": "restart", "container": "pth-grafana"}	2026-12-07 21:14:33.358167+00
65	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	SERVICE_UPDATED	service	11e0f290-eb50-4c3c-85c5-181636e7874b	172.19.0.1	{}	2026-12-07 21:14:43.605039+00
66	\N	system	TELEGRAM_HEALTH_REPORT_SENT				{}	2026-12-08 19:09:51.464842+00
67	\N	system	TELEGRAM_HEALTH_REPORT_SENT				{}	2026-12-08 19:40:48.079561+00
68	\N	system	TELEGRAM_HEALTH_REPORT_SENT				{}	2026-12-08 20:11:48.95189+00
69	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	ADMIN_2FA_VERIFIED			172.21.0.1	{}	2026-12-10 18:37:07.926238+00
70	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	FILE_DELETED	file	b576121e-1236-4ff8-a2dc-372d724383e6	172.21.0.1	{"name": "pollen.jpg"}	2026-12-10 18:38:09.828973+00
71	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	FILE_DELETED	file	90f05a11-43a1-4063-bc28-9aea4ea01192	172.21.0.1	{"name": "echinops.jpg"}	2026-12-10 18:38:12.864203+00
72	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PORTFOLIO_RESUME_UPLOADED			172.21.0.1	{}	2026-12-10 18:38:33.829302+00
73	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.21.0.1	{}	2026-12-10 18:40:59.784141+00
74	\N	system	TELEGRAM_HEALTH_REPORT_SENT				{}	2026-12-10 19:07:01.234913+00
75	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-11 08:18:11.353059+00
76	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-11 08:29:10.145899+00
77	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-11 08:40:10.001301+00
78	\N	system	TELEGRAM_LIVE_STATUS_UPDATED				{}	2026-12-11 08:48:10.1141+00
79	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-11 08:51:09.887201+00
80	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-11 09:02:09.879082+00
81	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-11 09:13:09.948349+00
82	\N	system	TELEGRAM_LIVE_STATUS_UPDATED				{}	2026-12-11 09:19:09.661531+00
83	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-11 09:24:09.550378+00
84	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-11 09:35:16.640649+00
85	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-11 09:58:59.502023+00
86	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 2, "threshold": 1}	2026-12-11 18:13:28.894232+00
87	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 1, "threshold": 1}	2026-12-18 12:18:50.727818+00
88	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 1, "threshold": 1}	2026-12-18 12:29:50.178053+00
89	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 1, "threshold": 1}	2026-12-18 12:40:50.20564+00
90	\N	system	TELEGRAM_LIVE_STATUS_UPDATED				{}	2026-12-18 12:48:50.158255+00
91	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 1, "threshold": 1}	2026-12-18 12:51:50.040189+00
92	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 1, "threshold": 1}	2026-12-18 13:02:50.006964+00
93	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 1, "threshold": 1}	2026-12-18 13:13:49.818733+00
94	\N	system	TELEGRAM_LIVE_STATUS_UPDATED				{}	2026-12-18 13:19:49.831218+00
95	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 1, "threshold": 1}	2026-12-18 13:24:49.92006+00
96	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 1, "threshold": 1}	2026-12-18 13:35:49.691959+00
97	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 1, "threshold": 1}	2026-12-18 13:46:49.692165+00
98	\N	system	TELEGRAM_LIVE_STATUS_UPDATED				{}	2026-12-18 13:50:49.647677+00
99	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 1, "threshold": 1}	2026-12-18 13:57:49.217975+00
100	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-18 14:08:58.509387+00
101	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-18 14:19:49.752832+00
102	\N	system	TELEGRAM_LIVE_STATUS_UPDATED				{}	2026-12-18 14:21:49.081754+00
103	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-18 14:30:50.15001+00
104	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-18 14:41:49.169811+00
105	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-18 14:52:49.062451+00
106	\N	system	TELEGRAM_LIVE_STATUS_UPDATED				{}	2026-12-18 14:52:49.218847+00
107	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-18 15:03:51.253458+00
108	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-18 15:14:48.757007+00
109	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 1, "threshold": 1}	2026-12-18 15:47:53.221448+00
110	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 1, "threshold": 1}	2026-12-18 15:58:52.786352+00
111	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-18 16:09:53.117645+00
112	\N	system	TELEGRAM_LIVE_STATUS_UPDATED				{}	2026-12-18 16:17:52.700343+00
113	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-18 16:20:52.436487+00
114	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-18 16:31:52.70737+00
115	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-18 16:42:51.315545+00
116	\N	system	TELEGRAM_LIVE_STATUS_UPDATED				{}	2026-12-18 16:48:55.508501+00
117	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	ADMIN_2FA_VERIFIED			172.21.0.1	{}	2026-12-18 16:49:39.616056+00
118	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-18 16:53:50.901476+00
119	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-18 17:04:50.632963+00
120	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	SERVICE_CREATED	service	1dce8cd7-7b29-45fb-afd4-1acb90987c43	172.21.0.1	{"slug": "devtwitter-ai", "container": "pth-app-devtwitter"}	2026-12-18 17:06:16.361576+00
121	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	CONTAINER_ACTION	service	1dce8cd7-7b29-45fb-afd4-1acb90987c43	172.21.0.1	{"action": "start", "container": "pth-app-devtwitter"}	2026-12-18 17:06:26.571032+00
122	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	CONTAINER_ACTION	service	1dce8cd7-7b29-45fb-afd4-1acb90987c43	172.21.0.1	{"action": "start", "container": "pth-app-devtwitter"}	2026-12-18 17:06:57.0696+00
123	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	CONTAINER_ACTION	service	1dce8cd7-7b29-45fb-afd4-1acb90987c43	172.21.0.1	{"action": "restart", "container": "pth-app-devtwitter"}	2026-12-18 17:09:45.348522+00
124	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	CONTAINER_ACTION	service	1dce8cd7-7b29-45fb-afd4-1acb90987c43	172.21.0.1	{"action": "restart", "container": "pth-app-devtwitter"}	2026-12-18 17:11:31.432154+00
125	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	SERVICE_ACL_GRANTED	service	1dce8cd7-7b29-45fb-afd4-1acb90987c43	172.21.0.1	{"granted_user_id": "1b42f14a-f120-4880-a5fc-6f95eed79c73"}	2026-12-18 17:11:50.022645+00
126	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	SERVICE_ACL_REVOKED	service	1dce8cd7-7b29-45fb-afd4-1acb90987c43	172.21.0.1	{"revoked_user_id": "1b42f14a-f120-4880-a5fc-6f95eed79c73"}	2026-12-18 17:12:26.808382+00
127	1b42f14a-f120-4880-a5fc-6f95eed79c73	user	LOGIN_SUCCESS			172.21.0.1	{}	2026-12-18 17:14:13.260472+00
128	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-18 17:15:50.909459+00
129	\N	system	TELEGRAM_LIVE_STATUS_UPDATED				{}	2026-12-18 17:19:50.47053+00
130	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-18 17:26:50.387135+00
131	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-18 17:37:51.916823+00
132	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-18 17:48:50.98805+00
133	\N	system	TELEGRAM_LIVE_STATUS_UPDATED				{}	2026-12-18 17:50:50.541075+00
134	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-18 17:59:50.260904+00
135	\N	recruiter	RECRUITER_PASS_USED	recruiter_pass	24c2f5d2-c87e-46e5-931b-4b52e84028a6	172.21.0.1	{"label": "Resume-2026"}	2026-12-18 17:59:57.78257+00
136	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	SERVICE_UPDATED	service	1dce8cd7-7b29-45fb-afd4-1acb90987c43	172.21.0.1	{}	2026-12-18 18:06:45.044251+00
137	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	SERVICE_UPDATED	service	1dce8cd7-7b29-45fb-afd4-1acb90987c43	172.21.0.1	{}	2026-12-18 18:07:20.252672+00
138	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PROJECT_GITHUB_IMPORTED	service	1dce8cd7-7b29-45fb-afd4-1acb90987c43	172.21.0.1	{"github_url": "https://github.com/alinekoeerad/devtwitter-ai"}	2026-12-18 18:07:36.095683+00
139	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PROJECT_CONTENT_UPDATED	service	1dce8cd7-7b29-45fb-afd4-1acb90987c43	172.21.0.1	{}	2026-12-18 18:07:39.271849+00
140	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PROJECT_GITHUB_IMPORTED	service	1dce8cd7-7b29-45fb-afd4-1acb90987c43	172.21.0.1	{"github_url": "https://github.com/alinekoeerad/devtwitter-ai"}	2026-12-18 18:08:36.883667+00
141	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PROJECT_CONTENT_UPDATED	service	1dce8cd7-7b29-45fb-afd4-1acb90987c43	172.21.0.1	{}	2026-12-18 18:08:42.157689+00
142	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-18 18:10:48.338244+00
143	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-18 18:21:57.080845+00
144	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-18 18:32:31.190087+00
145	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	CONTAINER_ACTION	service	1dce8cd7-7b29-45fb-afd4-1acb90987c43	172.21.0.1	{"action": "restart", "container": "pth-app-devtwitter"}	2026-12-19 11:34:44.808838+00
146	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 6, "threshold": 1}	2026-12-19 11:34:51.672345+00
147	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	CONTAINER_ACTION	service	1dce8cd7-7b29-45fb-afd4-1acb90987c43	172.21.0.1	{"action": "start", "container": "pth-app-devtwitter"}	2026-12-19 11:36:11.055701+00
148	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	CONTAINER_ACTION	service	1dce8cd7-7b29-45fb-afd4-1acb90987c43	172.21.0.1	{"action": "start", "container": "pth-app-devtwitter"}	2026-12-19 11:38:58.373149+00
149	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-19 11:45:51.385218+00
150	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-19 11:56:51.707784+00
151	\N	system	TELEGRAM_LIVE_STATUS_UPDATED				{}	2026-12-19 12:04:50.946844+00
152	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-19 12:07:50.869852+00
153	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	SERVICE_DELETED	service	1dce8cd7-7b29-45fb-afd4-1acb90987c43	172.21.0.1	{}	2026-12-19 12:08:59.870095+00
154	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	SERVICE_CREATED	service	6da4ed92-103f-48bd-9961-a0604acdbc6a	172.21.0.1	{"slug": "devtwitter-ai", "container": "pth-app-devtwitter"}	2026-12-19 12:13:10.901657+00
155	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PROJECT_GITHUB_IMPORTED	service	6da4ed92-103f-48bd-9961-a0604acdbc6a	172.21.0.1	{"github_url": "https://github.com/alinekoeerad/devtwitter-ai"}	2026-12-19 12:13:12.524208+00
156	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-19 12:18:50.956396+00
157	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.21.0.1	{}	2026-12-19 12:21:13.229798+00
158	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.21.0.1	{}	2026-12-19 12:21:26.551002+00
159	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.21.0.1	{}	2026-12-19 12:21:50.461967+00
160	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.21.0.1	{}	2026-12-19 12:21:51.545347+00
161	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.21.0.1	{}	2026-12-19 12:21:51.604917+00
162	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.21.0.1	{}	2026-12-19 12:21:51.767104+00
163	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.21.0.1	{}	2026-12-19 12:21:51.963668+00
164	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.21.0.1	{}	2026-12-19 12:21:52.108706+00
165	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.21.0.1	{}	2026-12-19 12:21:52.372941+00
166	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.21.0.1	{}	2026-12-19 12:21:52.520436+00
167	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.21.0.1	{}	2026-12-19 12:21:52.625238+00
168	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.21.0.1	{}	2026-12-19 12:21:52.886179+00
169	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.21.0.1	{}	2026-12-19 12:21:53.081409+00
170	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.21.0.1	{}	2026-12-19 12:21:53.170934+00
171	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.21.0.1	{}	2026-12-19 12:21:53.370353+00
172	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.21.0.1	{}	2026-12-19 12:21:53.591343+00
173	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.21.0.1	{}	2026-12-19 12:21:53.684505+00
182	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.21.0.1	{}	2026-12-19 12:21:55.312021+00
183	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.21.0.1	{}	2026-12-19 12:21:55.458079+00
184	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.21.0.1	{}	2026-12-19 12:21:55.768194+00
185	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.21.0.1	{}	2026-12-19 12:21:55.863378+00
186	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.21.0.1	{}	2026-12-19 12:21:56.033527+00
187	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.21.0.1	{}	2026-12-19 12:21:56.213197+00
174	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.21.0.1	{}	2026-12-19 12:21:53.877656+00
175	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.21.0.1	{}	2026-12-19 12:21:53.98532+00
176	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.21.0.1	{}	2026-12-19 12:21:54.277774+00
177	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.21.0.1	{}	2026-12-19 12:21:54.408036+00
178	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.21.0.1	{}	2026-12-19 12:21:54.581755+00
179	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.21.0.1	{}	2026-12-19 12:21:54.764601+00
180	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.21.0.1	{}	2026-12-19 12:21:54.917722+00
181	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.21.0.1	{}	2026-12-19 12:21:55.092026+00
188	\N	system	ALERT_TRIGGERED	metric	cpu		{"value": 91.9, "threshold": 85}	2026-12-19 12:36:15.590952+00
189	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-19 12:36:15.851019+00
190	\N	system	TELEGRAM_LIVE_STATUS_UPDATED				{}	2026-12-19 12:36:16.103907+00
191	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.21.0.1	{}	2026-12-19 12:38:52.675705+00
192	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	TELEGRAM_TEST_SENT			172.21.0.1	{}	2026-12-19 12:39:10.963148+00
193	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-19 12:47:15.563845+00
194	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PORTFOLIO_PROFILE_UPDATED			172.21.0.1	{}	2026-12-19 12:50:28.799312+00
195	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PORTFOLIO_PROFILE_UPDATED			172.21.0.1	{}	2026-12-19 12:54:16.21102+00
196	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-19 12:58:15.460438+00
197	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	SERVICE_UPDATED	service	6da4ed92-103f-48bd-9961-a0604acdbc6a	172.21.0.1	{}	2026-12-19 13:04:36.090308+00
198	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	CONTAINER_ACTION	service	6da4ed92-103f-48bd-9961-a0604acdbc6a	172.21.0.1	{"action": "restart", "container": "pth-app-devtwitter"}	2026-12-19 13:04:41.490365+00
199	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	SERVICE_UPDATED	service	6da4ed92-103f-48bd-9961-a0604acdbc6a	172.21.0.1	{}	2026-12-19 13:04:45.650259+00
200	\N	system	TELEGRAM_LIVE_STATUS_UPDATED				{}	2026-12-19 13:07:15.284296+00
201	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-19 13:09:15.281204+00
202	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-19 13:20:15.345359+00
203	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PORTFOLIO_AVATAR_UPDATED			172.21.0.1	{}	2026-12-19 13:29:05.328886+00
204	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PROJECT_GITHUB_IMPORTED	service	f0c264ba-c93c-43c1-810d-a5a157e06b91	172.21.0.1	{"github_url": "https://github.com/alinekoeerad/baba-khorram-honey"}	2026-12-19 13:30:06.245087+00
205	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PROJECT_CONTENT_UPDATED	service	f0c264ba-c93c-43c1-810d-a5a157e06b91	172.21.0.1	{}	2026-12-19 13:30:09.959428+00
206	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PROJECT_GITHUB_IMPORTED	service	04b64425-560c-405f-a18c-f7d29f79c974	172.21.0.1	{"github_url": "https://github.com/alinekoeerad/Self-driving-RC-car"}	2026-12-19 13:30:16.72846+00
207	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PROJECT_CONTENT_UPDATED	service	04b64425-560c-405f-a18c-f7d29f79c974	172.21.0.1	{}	2026-12-19 13:30:18.746324+00
208	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-19 13:30:55.133415+00
209	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PORTFOLIO_RESUME_UPLOADED			172.21.0.1	{}	2026-12-19 13:31:43.376664+00
210	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PORTFOLIO_AVATAR_UPDATED			172.21.0.1	{}	2026-12-19 13:34:23.725684+00
211	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PORTFOLIO_AVATAR_UPDATED			172.21.0.1	{}	2026-12-19 13:34:45.872993+00
212	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PORTFOLIO_AVATAR_UPDATED			172.21.0.1	{}	2026-12-19 13:35:13.015493+00
213	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-19 13:41:29.700434+00
214	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 3, "threshold": 1}	2026-12-19 13:52:29.679894+00
215	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	SERVICE_UPDATED	service	f0c264ba-c93c-43c1-810d-a5a157e06b91	172.21.0.1	{}	2026-12-19 13:53:29.029626+00
216	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	CONTAINER_ACTION	service	f0c264ba-c93c-43c1-810d-a5a157e06b91	172.21.0.1	{"action": "restart", "container": "pth-frontend"}	2026-12-19 13:54:06.021136+00
217	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	SERVICE_UPDATED	service	f0c264ba-c93c-43c1-810d-a5a157e06b91	172.21.0.1	{}	2026-12-19 13:54:30.371508+00
218	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	SERVICE_UPDATED	service	f0c264ba-c93c-43c1-810d-a5a157e06b91	172.21.0.1	{}	2026-12-19 13:54:46.94536+00
219	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 1, "threshold": 1}	2026-12-19 14:02:40.30389+00
220	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 1, "threshold": 1}	2026-12-19 14:13:40.188132+00
221	\N	system	TELEGRAM_LIVE_STATUS_UPDATED				{}	2026-12-19 15:38:20.752068+00
222	\N	system	TELEGRAM_LIVE_STATUS_UPDATED				{}	2026-12-19 16:09:20.569275+00
223	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	ADMIN_2FA_VERIFIED			172.21.0.1	{}	2026-12-19 17:04:53.020948+00
224	\N	system	TELEGRAM_LIVE_STATUS_UPDATED				{}	2026-12-19 17:30:49.394997+00
225	\N	system	TELEGRAM_LIVE_STATUS_UPDATED				{}	2026-12-19 18:01:50.887319+00
226	\N	system	TELEGRAM_LIVE_STATUS_UPDATED				{}	2026-12-19 18:32:48.714097+00
227	\N	system	TELEGRAM_LIVE_STATUS_UPDATED				{}	2026-12-19 19:03:48.189753+00
228	\N	system	TELEGRAM_LIVE_STATUS_UPDATED				{}	2026-12-19 19:34:49.008333+00
229	\N	system	TELEGRAM_LIVE_STATUS_UPDATED				{}	2026-12-19 20:05:48.160971+00
230	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	GARAGE_POST_UPDATED	garage_post	d8750ee4-8ce5-47f6-8acf-82f4618b0f96	172.21.0.1	{}	2026-12-19 20:17:08.656487+00
231	\N	system	TELEGRAM_LIVE_STATUS_UPDATED				{}	2026-12-19 20:36:47.349533+00
232	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	GARAGE_POST_UPDATED	garage_post	d8750ee4-8ce5-47f6-8acf-82f4618b0f96	172.21.0.1	{}	2026-12-19 20:46:26.997159+00
233	\N	public	ACCESS_REQUEST_CREATED	access_request	ebc19f73-b227-4c4a-a03f-731163cf7881	172.21.0.1	{"project_name": "Baba Khorram Honey Store", "project_slug": "baba-khorram-honey"}	2026-12-19 21:14:36.322077+00
234	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	ACCESS_REQUEST_APPROVED	access_request	ebc19f73-b227-4c4a-a03f-731163cf7881	172.21.0.1	{"project_name": "Baba Khorram Honey Store", "recruiter_pass_id": "9ce5ad6e-76fb-44e7-b3c1-1dd66045ced8"}	2026-12-19 21:14:52.662951+00
235	\N	recruiter	RECRUITER_PASS_USED	recruiter_pass	9ce5ad6e-76fb-44e7-b3c1-1dd66045ced8	172.21.0.1	{"label": "tet (Baba Khorram Honey Store)"}	2026-12-19 21:15:02.244214+00
236	\N	recruiter	RECRUITER_PASS_USED	recruiter_pass	9ce5ad6e-76fb-44e7-b3c1-1dd66045ced8	172.21.0.1	{"label": "tet (Baba Khorram Honey Store)"}	2026-12-19 21:17:25.066454+00
237	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PROJECT_CONTENT_UPDATED	service	f0c264ba-c93c-43c1-810d-a5a157e06b91	172.21.0.1	{}	2026-12-19 21:29:26.655703+00
238	\N	system	TELEGRAM_LIVE_STATUS_UPDATED				{}	2026-12-20 06:03:08.047823+00
239	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	GARAGE_POST_CREATED	garage_post	c73a8081-6cd4-4cf8-9c23-a9b0bc80fbda	172.21.0.1	{"slug": "acer-nitro-5-opencore-hackintosh"}	2026-12-20 09:00:47.225437+00
240	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	GARAGE_POST_UPDATED	garage_post	c73a8081-6cd4-4cf8-9c23-a9b0bc80fbda	172.21.0.1	{}	2026-12-20 09:01:02.978618+00
241	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	GARAGE_POST_UPDATED	garage_post	c73a8081-6cd4-4cf8-9c23-a9b0bc80fbda	172.21.0.1	{}	2026-12-20 09:01:12.237729+00
242	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	GARAGE_POST_UPDATED	garage_post	c73a8081-6cd4-4cf8-9c23-a9b0bc80fbda	172.21.0.1	{}	2026-12-20 09:01:58.900313+00
243	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PORTFOLIO_THEME_UPDATED			172.21.0.1	{"theme_colors": {"info": "#34D399", "accent": "#10B981", "border": "#1F2E26", "canvas": "#070B09", "surface": "#0F1512"}}	2026-12-20 09:35:26.455462+00
244	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PORTFOLIO_THEME_UPDATED			172.21.0.1	{"theme_colors": {"info": "#FBBF24", "accent": "#F59E0B", "border": "#2C271E", "canvas": "#0B0A08", "surface": "#14120E"}}	2026-12-20 09:35:47.321523+00
245	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PORTFOLIO_THEME_UPDATED			172.21.0.1	{"theme_colors": {"info": "#34D399", "accent": "#10B981", "border": "#1F2E26", "canvas": "#070B09", "surface": "#0F1512"}}	2026-12-20 09:36:06.703818+00
246	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PORTFOLIO_THEME_UPDATED			172.21.0.1	{"theme_colors": {"info": "#38BDF8", "accent": "#3B82F6", "border": "#27272A", "canvas": "#09090B", "surface": "#111114"}}	2026-12-20 09:38:16.759799+00
247	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PORTFOLIO_THEME_UPDATED			172.21.0.1	{"theme_colors": {"info": "#34D399", "accent": "#10B981", "border": "#1F2E26", "canvas": "#070B09", "surface": "#0F1512"}}	2026-12-20 10:01:41.795315+00
248	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PORTFOLIO_THEME_UPDATED			172.21.0.1	{"theme_colors": {}}	2026-12-20 10:01:55.743351+00
249	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PORTFOLIO_THEME_UPDATED			172.21.0.1	{"theme_colors": {"info": "#F87171", "accent": "#EF4444", "border": "#27272A", "canvas": "#09090B", "surface": "#111114"}}	2026-12-20 10:01:57.230878+00
250	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PORTFOLIO_THEME_UPDATED			172.21.0.1	{"theme_colors": {"info": "#38BDF8", "accent": "#3B82F6", "border": "#27272A", "canvas": "#09090B", "surface": "#111114"}}	2026-12-20 10:01:59.606113+00
251	\N	system	TELEGRAM_LIVE_STATUS_UPDATED				{}	2026-12-20 10:03:41.587946+00
252	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PORTFOLIO_THEME_UPDATED			172.21.0.1	{"theme_colors": {"info": "#34D399", "accent": "#10B981", "border": "#1F2E26", "canvas": "#070B09", "surface": "#0F1512"}}	2026-12-20 10:12:14.998531+00
253	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PORTFOLIO_THEME_UPDATED			172.21.0.1	{"theme_colors": {}}	2026-12-20 10:12:27.260434+00
254	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PORTFOLIO_THEME_UPDATED			172.21.0.1	{"theme_colors": {}}	2026-12-20 10:12:45.737272+00
255	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PORTFOLIO_THEME_UPDATED			172.21.0.1	{"theme_colors": {"info": "#F87171", "accent": "#EF4444", "border": "#015602", "canvas": "#09090B", "surface": "#111114"}}	2026-12-20 10:12:55.208197+00
256	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PORTFOLIO_THEME_UPDATED			172.21.0.1	{"theme_colors": {}}	2026-12-20 10:13:17.948977+00
257	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PORTFOLIO_THEME_UPDATED			172.21.0.1	{"theme_colors": {"info": "#38BDF8", "accent": "#3B82F6", "border": "#27272A", "canvas": "#09090B", "surface": "#111114"}}	2026-12-20 10:13:22.486766+00
258	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PORTFOLIO_THEME_UPDATED			172.21.0.1	{"theme_colors": {"info": "#34D399", "accent": "#10B981", "border": "#1F2E26", "canvas": "#070B09", "surface": "#0F1512"}}	2026-12-20 10:27:09.967269+00
259	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PORTFOLIO_THEME_UPDATED			172.21.0.1	{"theme_colors": {"info": "#FBBF24", "accent": "#F59E0B", "border": "#2C271E", "canvas": "#0B0A08", "surface": "#14120E"}}	2026-12-20 10:27:27.662958+00
260	20eae5b8-0c79-482f-8234-5c3b2ed27169	admin	PORTFOLIO_THEME_UPDATED			172.21.0.1	{"theme_colors": {"info": "#38BDF8", "accent": "#3B82F6", "border": "#27272A", "canvas": "#09090B", "surface": "#111114"}}	2026-12-20 10:27:37.565961+00
292	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 1, "threshold": 1}	2026-12-20 11:48:53.370577+00
293	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 1, "threshold": 1}	2026-12-20 11:59:52.200819+00
294	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 1, "threshold": 1}	2026-12-20 12:10:52.003633+00
295	\N	system	TELEGRAM_LIVE_STATUS_UPDATED				{}	2026-12-20 12:18:52.151133+00
296	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 1, "threshold": 1}	2026-12-20 12:21:52.352674+00
297	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 1, "threshold": 1}	2026-12-20 12:32:52.052819+00
298	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 1, "threshold": 1}	2026-12-20 12:43:51.954168+00
299	\N	system	TELEGRAM_LIVE_STATUS_UPDATED				{}	2026-12-20 12:49:51.871941+00
300	\N	system	ALERT_TRIGGERED	metric	service_down		{"value": 1, "threshold": 1}	2026-12-20 12:54:51.803124+00
\.


--
-- Data for Name: backup_runs; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.backup_runs (id, backup_type, status, s3_key, size_bytes, error_message, created_at, offsite_status, offsite_error) FROM stdin;
\.


--
-- Data for Name: file_acl; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.file_acl (id, file_id, user_id, can_download, expires_at, created_at) FROM stdin;
\.


--
-- Data for Name: files_metadata; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.files_metadata (id, s3_key, display_name, folder_path, size_bytes, mime_type, uploaded_by, created_at) FROM stdin;
\.


--
-- Data for Name: garage_media; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.garage_media (id, post_id, media_type, s3_key, mime_type, caption, created_at, filename, size_bytes) FROM stdin;
9297ef71-9a93-4de5-b756-f09fa0b4b6c2	d8750ee4-8ce5-47f6-8acf-82f4618b0f96	image	garage/media/d8750ee4-8ce5-47f6-8acf-82f4618b0f96-VGD3TKaT9Oz0kA-arth.png	image/png		2026-12-19 17:05:25.082517+00	arth.png	122657
0a22e528-e2e2-44cf-a47c-1f7dcd008ea6	d8750ee4-8ce5-47f6-8acf-82f4618b0f96	file	garage/media/d8750ee4-8ce5-47f6-8acf-82f4618b0f96-NNHrZ2e9-ujHbg-32-bit-pipelined-cpu-logisim.zip	application/x-zip-compressed		2026-12-19 20:46:05.793306+00	32-bit-pipelined-cpu-logisim.zip	61092
bdf5b5fc-e886-4a81-960f-ae88426706f0	d8750ee4-8ce5-47f6-8acf-82f4618b0f96	image	garage/media/d8750ee4-8ce5-47f6-8acf-82f4618b0f96-Lvu7WyxMvd1wkA-cpu.png	image/png		2026-12-19 20:49:06.319674+00	cpu.png	29373
4451f03a-87d6-4771-8ca9-4098f9a7fbca	c73a8081-6cd4-4cf8-9c23-a9b0bc80fbda	file	garage/media/c73a8081-6cd4-4cf8-9c23-a9b0bc80fbda--Bd-06oscddMPw-EFI-Acer-Nitro-5-AN515-55-53AG.zip	application/x-zip-compressed		2026-12-20 09:04:03.477614+00	EFI-Acer-Nitro-5-AN515-55-53AG.zip	20249486
\.


--
-- Data for Name: garage_posts; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.garage_posts (id, slug, title, summary, content_markdown, language, tags, github_url, live_url, cover_s3_key, cover_mime_type, is_published, is_pinned, view_count, published_at, created_at, updated_at) FROM stdin;
d8750ee4-8ce5-47f6-8acf-82f4618b0f96	32-bit-pipelined-cpu-logisim	32-bit Pipelined CPU with Hazard Detection & Data Forwarding (Logisim)	A complete 32-bit RISC-style CPU built from scratch in Logisim 2.7.1 featuring a custom ALU, 32-bit Register File (R0 = 0), Instruction Decoder, Memory, Hazard Detection, and Data Forwarding.	# 32-bit Pipelined RISC CPU & Dual Assembler\n\n**A Harvard-architecture 32-bit pipelined RISC processor in Logisim 2.7.1 with two-stage hazard stall detection, a zero-dependency Python CLI assembler, and an interactive React/TypeScript web assembler.**\n\n![Architecture](https://img.shields.io/badge/Architecture-32--bit%20RISC-6366f1?style=for-the-badge)\n![Pipeline](https://img.shields.io/badge/Pipeline-4--Stage%20%2B%20Hazard%20Stall-10b981?style=for-the-badge)\n![Simulator](https://img.shields.io/badge/Simulator-Logisim%202.7.1-f59e0b?style=for-the-badge)\n![Assembler](https://img.shields.io/badge/Assembler-Python%203%20%26%20TypeScript-3b82f6?style=for-the-badge)\n![ISA](https://img.shields.io/badge/ISA-24%20Opcodes%20%2B%20Pseudo--Ops-ec4899?style=for-the-badge)\n\n---\n\n## Project Overview\n\nThis repository contains the complete hardware design and toolchain for a custom **32-bit Pipelined RISC CPU** (`AliNekoeeRad560Final.circ`):\n\n- **Harvard Architecture:** Separate 24-bit address × 32-bit word **Instruction RAM** and **Data RAM** for conflict-free instruction fetch and data memory access.\n- **32 × 32-bit Register File:** 32 general-purpose 32-bit registers (`R0`–`R31`) with `R0` hardwired to `0`.\n- **Pipeline Hazard Detection (`DHS`):** Detects Read-After-Write (RAW) and load-use data hazards across pipeline stages and stalls the pipeline until dependencies clear.\n- **Dual-Mode Assembler:** Assemble human-readable RISC assembly (with labels, comments, hex/binary literals, and pseudo-instructions) into Logisim `v2.0 raw` images using either `cpu_assembler.py` or the `web-assembler/` React UI.\n\n---\n\n## Architecture & Pipeline\n\nThe processor implements a **4-stage pipeline** (**IF** → **DOF / ID** → **EX** → **WB**) with two-stage **Hazard Stall Detection (`DHS`)** and branch/jump control in `CPU with Hazard`:\n\n```mermaid\nflowchart LR\n    subgraph IF["1. Instruction Fetch (IF)"]\n        PC["Program Counter (PC)"] --> ADD4["PC + 1 Adder"]\n        PC --> IRAM["Instruction RAM (24x32)"]\n    end\n\n    subgraph ID["2. Decode & Operand Fetch (DOF / ID)"]\n        DEC["Instruction Decoder"]\n        RF["Register File (32x32, R0 = 0)"]\n        CU["Constant Unit (Sign / Zero Ext)"]\n    end\n\n    subgraph EX["3. Execute & Memory (EX)"]\n        FU["Function Unit (ALU + Shifter + Zero Detect)"]\n        DRAM["Data RAM (24x32)"]\n    end\n\n    subgraph WB["4. Write Back (WB)"]\n        MUX["WB MUX (ALU / Mem / PC+1)"]\n    end\n\n    IRAM -->|"32-bit Instruction"| DEC\n    IRAM -->|"RS1 / RS2 / Imm"| RF\n    IRAM -->|"15-bit Imm"| CU\n    RF -->|"Operand A & B"| FU\n    CU -->|"Extended Imm"| FU\n    FU -->|"Address / Data"| DRAM\n    FU -->|"ALU / Shift Result"| MUX\n    DRAM -->|"Mem Read Data"| MUX\n    MUX -->|"Write Data (DR)"| RF\n\n    DEC -.->|"Hazard Detection (DHS Stall / Branch Control)"| PC\n```\n\n---\n\n## Hardware Subcircuits (`AliNekoeeRad560Final.circ`)\n\n| Subcircuit | Role & Responsibilities |\n| :--- | :--- |\n| **`CPU with Hazard`** | Top-level processor integrating two-stage `Hazard` stall detection (`DHS`) *(recommended for running programs)*. |\n| **`CPU`** | Base 32-bit pipelined CPU datapath and control without hazard stall logic. |\n| **`Instruction decoder`** | Decodes the 7-bit opcode `[31:25]` into datapath control signals (`FS`, `MB`, `MD`, `RW`, `MW`, `PS`, etc.). |\n| **`Register file with R0 = 0`** | 32 × 32-bit register bank (`R0`–`R31`) where `R0` is permanently hardwired to `0x00000000`. |\n| **`Function Unit`** | Execution core combining `ALU`, `Shifter`, and `Zero Detect`. |\n| **`ALU`** (`Arthmetic_CIRC`, `Logic_CIRC`) | Performs 32-bit arithmetic (`ADD`, `SUB`, `SLT`) and bitwise logic (`AND`, `OR`, `XOR`, `NOT`). |\n| **`Shifter`** | 32-bit barrel shifter supporting logical left (`LSL`) and logical right (`LSR`) shifts by `0..31` bits. |\n| **`Zero Detect`** | Evaluates zero condition on source operands for conditional branches (`BZ`, `BNZ`). |\n| **`Constant Unit`** | Performs 15-bit to 32-bit sign-extension (`ADI`, `SBI`, branches) and zero-extension (`AIU`, `SIU`, logic immediates). |\n| **`Memory`** | Data memory subsystem wrapping a 24-bit address × 32-bit word RAM. |\n| **`Hazard`** | Detects RAW and load-use hazards (`AA`/`BA` vs `DA`) and asserts `DHS` to stall the pipeline when needed. |\n| **`Data Forwarding`** | Empty placeholder subcircuit in the `.circ` file (hazards are resolved via `Hazard` stalls). |\n\n---\n\n## 32-bit Instruction Encoding\n\nEvery instruction is fixed-width **32 bits**, with a 7-bit opcode in bits `[31:25]`:\n\n```text\nR-Type (Register-Register):\n 31       25 24    20 19    15 14    10 9               0\n+-----------+--------+--------+--------+-----------------+\n| Opcode(7) | DR (5) | SA (5) | SB (5) |   Unused (10)   |\n+-----------+--------+--------+--------+-----------------+\n\nI / S / B / J-Type (Immediate / Shift / Branch / Jump):\n 31       25 24    20 19    15 14                        0\n+-----------+--------+--------+--------------------------+\n| Opcode(7) | DR (5) | SA (5) |   IM / SH / Offset (15)  |\n+-----------+--------+--------+--------------------------+\n```\n\n- **`DR` (`[24:20]`)**: Destination register (`R0`–`R31`)\n- **`SA` (`[19:15]`)**: Source register A (`R0`–`R31`)\n- **`SB` (`[14:10]`)**: Source register B (`R0`–`R31`)\n- **`IM / SH / Offset` (`[14:0]`)**: 15-bit immediate value, 5-bit shift amount (`0..31`), or PC-relative branch offset (`target - (PC + 1)`)\n\n---\n\n## Instruction Set Architecture (ISA)\n\n### Core Hardware Instructions (24 Opcodes)\n\n| Mnemonic | Opcode | Format | Category | Syntax | Operation |\n| :--- | :---: | :---: | :--- | :--- | :--- |\n| `NOP` | `0x00` | `Z` | Control | `NOP` | No operation (`0x00000000`) |\n| `ADD` | `0x02` | `R` | Arithmetic | `ADD DR, SA, SB` | `DR = SA + SB` |\n| `SUB` | `0x05` | `R` | Arithmetic | `SUB DR, SA, SB` | `DR = SA - SB` |\n| `SLT` | `0x65` | `R` | Arithmetic | `SLT DR, SA, SB` | `DR = (SA < SB) ? 1 : 0` |\n| `ADI` | `0x22` | `I` | Arithmetic | `ADI DR, SA, IM` | `DR = SA + sign_ext(IM)` |\n| `SBI` | `0x25` | `I` | Arithmetic | `SBI DR, SA, IM` | `DR = SA - sign_ext(IM)` |\n| `AIU` | `0x42` | `I` | Arithmetic | `AIU DR, SA, IM` | `DR = SA + zero_ext(IM)` |\n| `SIU` | `0x45` | `I` | Arithmetic | `SIU DR, SA, IM` | `DR = SA - zero_ext(IM)` |\n| `AND` | `0x08` | `R` | Logic | `AND DR, SA, SB` | `DR = SA & SB` |\n| `OR` | `0x09` | `R` | Logic | `OR DR, SA, SB` | `DR = SA \\| SB` |\n| `XOR` | `0x0A` | `R` | Logic | `XOR DR, SA, SB` | `DR = SA ^ SB` |\n| `NOT` | `0x0C` | `R` | Logic | `NOT DR, SA` | `DR = ~SA` |\n| `ANI` | `0x28` | `I` | Logic | `ANI DR, SA, IM` | `DR = SA & zero_ext(IM)` |\n| `ORI` | `0x29` | `I` | Logic | `ORI DR, SA, IM` | `DR = SA \\| zero_ext(IM)` |\n| `XRI` | `0x2A` | `I` | Logic | `XRI DR, SA, IM` | `DR = SA ^ zero_ext(IM)` |\n| `LSL` | `0x2D` | `S` | Shift | `LSL DR, SA, SH` | `DR = SA << SH` (`SH`: `0..31`) |\n| `LSR` | `0x2E` | `S` | Shift | `LSR DR, SA, SH` | `DR = SA >> SH` (`SH`: `0..31`) |\n| `LD` | `0x10` | `I` | Memory | `LD DR, (SA)` | `DR = Mem[SA]` |\n| `ST` | `0x20` | `I` | Memory | `ST SA, SB` | `Mem[SA] = SB` |\n| `BZ` | `0x60` | `B` | Branch & Jump | `BZ SA, label` | If `SA == 0`, `PC += offset` |\n| `BNZ` | `0x48` | `B` | Branch & Jump | `BNZ SA, label` | If `SA != 0`, `PC += offset` |\n| `JMP` | `0x68` | `J` | Branch & Jump | `JMP label` | Unconditional `PC += offset` |\n| `JML` | `0x30` | `J` | Branch & Jump | `JML DR, label` | `DR = PC + 1`, `PC += offset` |\n| `JMR` | `0x70` | `R` | Branch & Jump | `JMR SA` | `PC = SA` |\n\n> **Hardware Note on `BZ` vs `BNZ`:** In `AliNekoeeRad560Final.circ`, `BZ` (`0x60`) drives `FS = 0000` so `Zero Detect` checks `SA == 0` directly. `BNZ` (`0x48`) sets `FS = 1000` (bitwise `AND` with the sign-extended immediate), so loops on `CPU with Hazard` should prefer `BZ` + `JMP`.\n\n### Pseudo-Instructions & Mnemonic Aliases\n\n| Pseudo / Alias | Syntax | Assembles To | Description |\n| :--- | :--- | :--- | :--- |\n| `LI` | `LI DR, IM` | `ADI DR, R0, IM` | Load 15-bit immediate into `DR` |\n| `MOV` | `MOV DR, SA` | `ADI DR, SA, 0` | Copy `SA` into `DR` |\n| `SUBI` | `SUBI DR, SA, IM` | `SBI DR, SA, IM` | Alias for `SBI` |\n| `SHL` | `SHL DR, SA, SH` | `LSL DR, SA, SH` | Alias for `LSL` |\n| `SHR` | `SHR DR, SA, SH` | `LSR DR, SA, SH` | Alias for `LSR` |\n\n---\n\n## Assemblers\n\nBoth assemblers implement an identical **two-pass assembly pipeline**:\n\n1. **Pass 1 (Symbol Resolution):** Strips `;` and `#` comments, parses labels (`label:`), and records instruction addresses (`PC`).\n2. **Pass 2 (Code Generation):** Encodes 32-bit machine words, supports decimal, hex (`0x...`), and binary (`0b...`) literals, accepts optional parentheses on memory operands (`LD R5, (R4)` or `LD R5, R4`), computes PC-relative branch offsets (`target - (PC + 1)`), and outputs Logisim `v2.0 raw` hex images.\n\n### 1. Python CLI Assembler (`cpu_assembler.py`)\n\nZero external dependencies — runs on any **Python 3** environment.\n\n```bash\n# Assemble to a .hex file\npython cpu_assembler.py program.asm -o program.hex\n\n# Or print Logisim v2.0 raw output directly to stdout\npython cpu_assembler.py program.asm\n```\n\n### 2. Interactive Web Assembler (`web-assembler/`)\n\nA drop-in React/TypeScript widget designed for portfolio sites and browser-based workflows:\n\n- **`web-assembler/cpuAssembler.ts`** — Pure TypeScript two-pass assembler (`assembleProgram`), complete `ISA_INSTRUCTIONS` metadata, and 4 built-in `PRESET_PROGRAMS`:\n  - **Sum 1..10** (`BNZ` loop computing `55` in `R2`)\n  - **Fibonacci** (generates `F(8)` and stores it in `Mem[0]`)\n  - **Memory & Bitwise** (`LD`, `ST`, `LSL`, `LSR`, `ORI`, `NOT`)\n  - **Hazard Stall Test** (back-to-back RAW & load-use hazard stall test)\n- **`web-assembler/CpuAssemblerWidget.tsx`** — Interactive `"use client"` React component featuring:\n  - Split assembly editor with live line-by-line error reporting\n  - **Logisim `v2.0 raw`** output tab with one-click **Copy** and **`program.hex` Download**\n  - **Bit Breakdown** table showing `PC`, hex word, and color-coded `Opcode(7) · DR(5) · SA(5) · SB/IM(15)` fields\n  - **ISA Reference** tab searchable at a glance\n\n> **Integration Note:** `CpuAssemblerWidget.tsx` uses Tailwind CSS utility classes, `lucide-react` icons, and imports from `@/lib/cpuAssembler` (adjust the import path to match your React/Next.js project layout).\n\n---\n\n## Running a Program in Logisim 2.7.1\n\n1. Assemble your `.asm` source file into a `.hex` file using `cpu_assembler.py` or `CpuAssemblerWidget`.\n2. Open **`AliNekoeeRad560Final.circ`** in **Logisim 2.7.1**.\n3. Double-click **`CPU with Hazard`** in the left circuit explorer (recommended so pipeline stalls and forwarding are active).\n4. Right-click the instruction **`RAM`** component → **`Load Image...`** → select your generated `program.hex`.\n5. Enable simulation via **`Simulate → Simulation Enabled`** (`Ctrl+E`), then tick the clock manually (`Ctrl+T`) or enable **`Simulate → Ticks Enabled`** (`Ctrl+K`).\n\n---\n\n## Included Examples (`examples/`)\n\nAll examples below are hardware-verified for `CPU with Hazard` and come with pre-assembled `.hex` images ready to load in Logisim:\n\n| Example | Assembly Source | Logisim Image | Expected `Data RAM` Output |\n| :--- | :--- | :--- | :--- |\n| **Quick Add (~14 ticks)** | [`quick_add.asm`](examples/quick_add.asm) | [`quick_add.hex`](examples/quick_add.hex) | `Mem[0..1] = [0x2A (42), 0x12 (18)]` |\n| **Sum 1..10** | [`sum_1_to_10.asm`](examples/sum_1_to_10.asm) | [`sum_1_to_10.hex`](examples/sum_1_to_10.hex) | `Mem[0] = 55` (`0x37`) |\n| **Fibonacci (10 terms)** | [`fibonacci.asm`](examples/fibonacci.asm) | [`fibonacci.hex`](examples/fibonacci.hex) | `Mem[0..9] = [0, 1, 1, 2, 3, 5, 8, 13, 21, 34]` |\n| **Bitwise & Shift** | [`bitwise_shift.asm`](examples/bitwise_shift.asm) | [`bitwise_shift.hex`](examples/bitwise_shift.hex) | `Mem[0..3] = [0xF5, 0x3D, 0x0A, 0x05]` |\n| **Bubble Sort + Stats** | [`bubble_sort_stats.asm`](examples/bubble_sort_stats.asm) | [`bubble_sort_stats.hex`](examples/bubble_sort_stats.hex) | `Mem[0..5] = [7, 13, 21, 42, 64, 99]`, `Mem[8..12] = [246, 7, 99, 22, 0x6307]`, `Mem[15] = 0x1337` |\n\n---\n\n## Repository Structure\n\n```text\n32-bit-pipelined-cpu-logisim/\n├── AliNekoeeRad560Final.circ             # Logisim 2.7.1 32-bit Pipelined RISC CPU circuit\n├── cpu_assembler.py                      # Python 3 CLI two-pass assembler\n├── README.md                             # Project documentation & ISA reference\n├── examples/\n│   ├── quick_add.asm                     # Ultra-fast arithmetic & store (~14 clock ticks)\n│   ├── quick_add.hex                     # Pre-assembled Logisim image\n│   ├── sum_1_to_10.asm                   # Simple loop: sum 1..10 = 55\n│   ├── sum_1_to_10.hex                   # Pre-assembled Logisim image\n│   ├── fibonacci.asm                     # Fibonacci sequence F(0)..F(9)\n│   ├── fibonacci.hex                     # Pre-assembled Logisim image\n│   ├── bitwise_shift.asm                 # Straight-line bitwise, shift & load-use test\n│   ├── bitwise_shift.hex                 # Pre-assembled Logisim image\n│   ├── bubble_sort_stats.asm             # Showcase Bubble Sort + Subroutine Analytics\n│   └── bubble_sort_stats.hex             # Pre-assembled Logisim image\n└── web-assembler/\n    ├── cpuAssembler.ts                   # TypeScript two-pass assembler & presets\n    └── CpuAssemblerWidget.tsx            # Interactive React/Tailwind assembler UI\n```\n	en	["Computer Architecture", "Logisim", "CPU", "Digital Logic", "Hardware"]			garage/covers/d8750ee4-8ce5-47f6-8acf-82f4618b0f96-v39E2tY39CQ-hazard cpu.png	image/png	t	f	17	2026-12-19 16:59:48.396654+00	2026-12-19 16:59:48.396654+00	2026-12-19 20:50:20.998138+00
c73a8081-6cd4-4cf8-9c23-a9b0bc80fbda	acer-nitro-5-opencore-hackintosh	Running macOS on an Acer Nitro 5 (OpenCore Hackintosh)	Custom OpenCore EFI built from scratch for the Acer Nitro 5 (AN515-55-53AG), featuring ACPI patches, Intel UHD graphics acceleration, disabled GTX 1650, and native audio & Wi-Fi.	Installing macOS on a gaming laptop is never supposed to be easy—and that was pretty much the whole point. Back when I put this together (manually digging through the Dortania guide, ACPI tables, and kernel logs without an AI assistant to debug my `config.plist`), I wanted to see how close I could get my **Acer Nitro 5 (AN515-55-53AG)** to running like a native MacBook.\n\n---\n\n## The Target Machine\n\n| Component | Hardware |\n| :--- | :--- |\n| **Laptop** | Acer Nitro 5 (`AN515-55-53AG`) |\n| **CPU** | Intel Core i5-10300H (10th Gen Comet Lake-H) |\n| **iGPU** | Intel UHD Graphics (630) |\n| **dGPU** | NVIDIA GeForce GTX 1650 4GB *(disabled)* |\n| **Audio** | Realtek ALC295 |\n| **Networking** | Intel Wi-Fi 6 AX201 + Realtek RTL8111 Ethernet |\n| **Storage** | NVMe SSD |\n\n---\n\n## Putting the OpenCore EFI Together\n\nInstead of grabbing a prebuilt EFI off a forum, I built the configuration from scratch around **OpenCore** and `MacBookPro16,3` SMBIOS. The real work wasn't installing macOS—it was convincing the kernel that a Windows gaming laptop speaks the same ACPI language as Apple hardware.\n\n### 1. Taming ACPI & Power Management\nLaptops are notorious for messy ACPI tables. To get stable boot, sleep, and CPU power states, I patched and injected a minimal set of SSDTs:\n- **Clock & RTC Stability:** Disabled the modern `AWAC` system clock (`SSDT-AWAC`) and paired it with `RTCMemoryFixup` so the BIOS wouldn't panic or reset CMOS on reboot.\n- **CPU & Embedded Controller:** Enabled native XCPM power management (`SSDT-PLUG-DRTNIA`) and spoofed the Embedded Controller + USB power properties (`SSDT-EC-USBX-LAPTOP`, `SSDT-RHUB`).\n- **Sleep / Wake:** Fixed instant-wake loops by injecting `SSDT-GPRW` alongside a `GPRW` → `XPRW` ACPI rename, plus `_OSI` → `XOSI` (`SSDT-XOSI`) to keep Windows-specific ACPI paths alive.\n\n### 2. Graphics Acceleration & Killing the GTX 1650\nModern macOS has no drivers for NVIDIA Turing cards, and leaving the GTX 1650 powered on just drains battery and breaks boot.\n- Disabled the discrete GPU cleanly via `boot-args` (`-wegnoegpu`).\n- Configured Intel UHD Graphics framebuffer patching (`AAPL,ig-platform-id`: `0900a53e`, `framebuffer-stolenmem`, `framebuffer-fbmem`) with `WhateverGreen`.\n- Enabled native display brightness control using `SSDT-PNLF-CFL` and `enable-backlight-registers-fix`.\n\n### 3. Audio, Storage & Connectivity\n- **Audio:** Injected `layout-id = 3` with `alc-delay = 500` via `AppleALC` to get speakers and microphone working cleanly.\n- **Networking:** Got Intel AX201 Wi-Fi running natively through `AirportItlwm` and Gigabit Ethernet via `RealtekRTL8111`.\n- **Storage & Input:** Added `NVMeFix` for better SSD power management and `VoodooPS2Controller` (with `VoodooInput`) for keyboard and basic pointer support.\n\n---\n\n## Trade-offs & Honest Limitations\n\nHackintoshing a gaming laptop always comes with hardware realities you can't patch away:\n- **No dGPU / No HDMI:** Because the HDMI port on the Nitro 5 is wired directly to the GTX 1650, disabling the NVIDIA card means no external HDMI output under macOS.\n- **Left as Future Tweaks:** Since this was a personal experiment rather than a permanent daily driver, I never finished adding `VoodooI2C` for full multi-touch gestures, `SMCBatteryManager` for battery readouts, Intel Bluetooth kexts, or a custom `USBMap.kext`.\n\n---\n\n## Why This Project Still Matters to Me\n\nEven though Apple Silicon has made Hackintoshes more of a relic today, building this EFI taught me more about **UEFI bootloaders, ACPI tables, kernel extensions, and PCI device properties** than any textbook ever did. Debugging a kernel panic line-by-line until the Apple logo finally turns into a desktop with working graphics and Wi-Fi is a feeling that's hard to beat.\n\n> The sanitized OpenCore EFI (with personal SMBIOS serials stripped) is archived in the GitHub repository linked above for reference.	en	["Hackintosh", "OpenCore", "macOS", "ACPI", "Systems"]					t	f	11	2026-12-20 09:01:12.218402+00	2026-12-20 09:00:47.178894+00	2026-12-20 09:01:58.887214+00
\.


--
-- Data for Name: portfolio_entries; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.portfolio_entries (id, entry_type, title, subtitle, description, sort_order, metadata, updated_at, image_s3_key, image_mime_type, image_caption, text_direction) FROM stdin;
d35d2c45-0d3a-43c5-9082-0c389567b074	skill	AI, LLMs & Computer Vision	Core Focus	LLM Applications, Multimodal RAG, Hybrid Search & Reranking, Agentic AI, OpenCV, ArUco, Foundation Model Platforms	0	{}	2026-12-19 12:58:30.921688+00				ltr
fc4721b6-88d9-4363-b1aa-edabb06ec9cf	skill	Backend & Full-Stack Development	Web & Software	Python, Django, C# / .NET (WPF), Java, HTML & CSS, REST APIs	0	{}	2026-12-19 12:59:09.770896+00				ltr
8e2382eb-1915-437b-abc6-e9f594d3a7a0	skill	Databases	Data Layer	PostgreSQL, MySQL, Microsoft SQL Server, Oracle Database	0	{}	2026-12-19 12:59:44.470176+00				ltr
d7251e54-fd8e-4449-89f3-e30d3a59a262	skill	Tools, Mobile & Systems	DevOps & Embedded	Git, Docker, Linux, Flutter, Dart, Android Studio, C, Assembly, Mechatronics	0	{}	2026-12-19 13:00:14.557996+00				ltr
63ba89dd-4877-4d22-90d0-fc3c4afe5852	experience	Software Engineering Intern	Iran Khodro (IKCO) · Jun 2023 – Sep 2023	Developed an internal inventory management web application for Paint Shop 2 at Iran Khodro, streamlining stock tracking and operational workflows.	20	{}	2026-12-19 13:27:53.928069+00				ltr
814eb078-6d30-484f-b477-3946a83ab6d0	education	M.Sc. in Computer Engineering (Software Engineering)	Kharazmi University, Tehran · 2026 – Present	Graduate studies focusing on Software Engineering, Artificial Intelligence, LLM Applications, and Agentic AI systems.	10	{}	2026-12-19 13:27:53.928069+00				ltr
355ad5f1-0d57-47b9-a00d-5714daa8e551	education	B.Sc. in Computer Engineering (Software Engineering)	University of Zanjan · 2020 – 2025	Focused on software architecture, databases, computer vision, and intelligent systems. Built an Autonomous RC Car exploration system as an academic project.	20	{}	2026-12-19 13:27:53.928069+00				ltr
9edb148d-6ea0-4215-9133-a648b15ea75b	experience	Freelance Full-Stack Web Developer	Self-Employed · Sep 2026 – Present	Designed, developed, and deployed full-stack web applications and backend systems for clients (including [vakilkianersi.ir](https://vakilkianersi.ir)), handling database architecture, server deployment, and end-to-end delivery.	10	{}	2026-12-19 13:27:53.928069+00				ltr
9db7d647-c45c-4acd-bf23-9c20d196ecd1	achievement	LLM Applications Certification	Quera · 2026 (31-Day Intensive)	Completed an intensive 31-day engineering course on Quera with a full score, focused on designing, evaluating, and deploying real-world Large Language Model applications.	0	{}	2026-12-19 13:33:19.681521+00	portfolio/entries/9db7d647-c45c-4acd-bf23-9c20d196ecd1-d7cbGmDFiPM-c7b9c5d8a25a459fb25e9cb3beb70030.jpg	image/jpeg		ltr
\.


--
-- Data for Name: portfolio_profile; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.portfolio_profile (id, full_name, headline, bio_markdown, avatar_s3_key, resume_pdf_s3_key, social_links, updated_at, hero_title, avatar_mime_type, logo_s3_key, logo_mime_type, bio_direction, theme_colors) FROM stdin;
a585c789-25eb-4037-81f4-0cd91ec5e662	Ali Nekoee Rad	AI & Full-Stack Software Engineer | LLM Applications, RAG & Backend Development	Computer Engineering graduate from the University of Zanjan and M.Sc. student in Software Engineering at Kharazmi University, Tehran. Focused on Artificial Intelligence, Computer Vision, and building intelligent software systems. Creator of DevTwitter AI, a bilingual (Persian/English) Multimodal RAG knowledge assistant featuring Hybrid Search and Reranking, as well as an autonomous exploration robot powered by Python, OpenCV, A*, and a real-time C#/.NET WPF control dashboard. Experienced in Full-Stack and Backend development, databases, and software deployment with commercial client projects. Currently focused on LLM Applications, RAG architectures, and Agentic AI systems.	portfolio/avatar-1797687312-compressed_portrait.jpg	portfolio/resume-1797687103.pdf	{"github": "https://github.com/alinekoeerad"}	2026-12-20 10:27:37.551559+00	Building resilient backend infrastructure and agentic AI systems.	image/jpeg			ltr	{"info": "#38BDF8", "accent": "#3B82F6", "border": "#27272A", "canvas": "#09090B", "surface": "#111114"}
\.


--
-- Data for Name: project_media; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.project_media (id, service_id, media_type, s3_key, mime_type, caption, sort_order, created_at) FROM stdin;
89bff2ff-04a7-4876-9711-f800bbe2d237	66c328b8-2f8e-4136-b76e-b71d271410a4	image	portfolio/media/w4jm0zaoBySDYA-photo_2026-12-08_21-44-47.jpg	image/jpeg		0	2026-12-08 18:41:48.270686+00
80cb63ee-9c23-42a9-85c2-5bddb6d82047	8f67586f-a696-4f91-b267-34aa677be07b	image	portfolio/media/MlqLGTMPo1BgHA-Gemini_Generated_Image_zgh30czgh30czgh3.jpg	image/jpeg		0	2026-12-08 18:42:08.097664+00
b4928250-04aa-4440-a7c9-4f0faa83b4f7	04b64425-560c-405f-a18c-f7d29f79c974	image	portfolio/media/9VAm2IamEk51Mw-Screenshot 2026-11-29 000311.png	image/png		10	2026-12-19 20:22:29.409609+00
2093094c-6137-4f21-99c9-722cab399bef	04b64425-560c-405f-a18c-f7d29f79c974	image	portfolio/media/KZ66vMJiuyc14g-Screenshot (512).png	image/png		20	2026-12-19 20:22:29.546704+00
153229ac-5240-4010-b79a-70c5a813da05	04b64425-560c-405f-a18c-f7d29f79c974	video	portfolio/media/aop_ywzHeRa4DQ-فیلم عملکرد ربات در UI.mp4	video/mp4		30	2026-12-19 20:25:19.852585+00
575a9d04-508a-417c-8834-af433dce2eb8	04b64425-560c-405f-a18c-f7d29f79c974	video	portfolio/media/Ew9Ehc8HV9N0KQ-ویدیو عملکرد ربات.mp4	video/mp4		40	2026-12-19 20:25:26.436004+00
\.


--
-- Data for Name: projects_services; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.projects_services (id, slug, name, description, type, access_mode, internal_url, public_host_or_path, container_name, maintenance_mode, tech_stack, github_url, created_at, updated_at, content_markdown, content_source, github_synced_at, show_in_portfolio, live_url, live_url_label, allow_access_request, access_request_label, is_featured, text_direction) FROM stdin;
5b9a7d29-9975-4f7c-8056-5ca65691a926	silo-s3-storage	Silo S3 Storage		hosted_app	private		http://s3-console.localhost	pth-minio	f	[]		2026-12-07 19:01:53.188299+00	2026-12-07 19:01:53.188299+00		manual	\N	f		Live Demo	f	Request Demo Access	t	ltr
8f67586f-a696-4f91-b267-34aa677be07b	ai-load-tester	AI Load Tester		showcase	specific_users		https://github.com/alinekoeerad/personal-tech-hub		f	[]		2026-12-07 19:02:45.971664+00	2026-12-07 19:02:45.971664+00		manual	\N	f		Live Demo	f	Request Demo Access	t	ltr
66c328b8-2f8e-4136-b76e-b71d271410a4	ai-agent-demo	AI Agent Demo		hosted_app	recruiter		http://grafana.localhost		f	[]		2026-12-07 20:07:29.662318+00	2026-12-07 20:08:12.419759+00		manual	\N	f		Live Demo	f	Request Demo Access	t	ltr
04b64425-560c-405f-a18c-f7d29f79c974	autonomous-rc-car	Autonomous RC Car	Autonomous exploration robot powered by Python, OpenCV, ArUco localization, A* pathfinding, and a real-time C#/.NET WPF control dashboard.	showcase	public				f	["Python", "OpenCV", "A* Pathfinding", "ArUco", "C# / .NET WPF", "Mechatronics"]	https://github.com/alinekoeerad/Self-driving-RC-car	2026-12-19 13:27:53.928069+00	2026-12-19 13:30:18.729465+00	Autonomous Exploration Robot & Vision-Based Topological Mapping\nThis project is the implementation of an autonomous robotic system designed to explore unknown environments, generate a topological map, and navigate intelligently to user-specified points. The system consists of a mobile robot (RC Car), a central processing server (written in Python), and a controller software (written in C#).\n\n🌟 Key Features\nFully Autonomous Exploration: The robot automatically traverses and maps out the entire accessible environment using an enhanced version of the Frontier-based Exploration algorithm.\n\nTopological Mapping: Instead of grid-based maps, the system constructs a topological graph of the environment where each node represents a key location (an ArUco marker).\n\nPrecise Visual Localization: To overcome the cumulative error of odometry, the system uses ArUco visual markers as a "Virtual GPS." These markers provide the robot with precise, absolute position and orientation data.\n\nIntelligent Navigation: Once the map is complete, the system uses the A* search algorithm to calculate the shortest path between the robot and a user-selected destination and guides the robot along that path.\n\nCentralized Control & Monitoring: A desktop application (WPF) allows the user to monitor the robot's camera feed, the live map generation, and system logs in real-time, as well as manage the entire process.\n\n📐 System Architecture\nThe system follows a Client-Server architecture with the following components:\n\nCentral Server (Python):\n\nProcessing Core: Responsible for running the main algorithms, including exploration, localization, ArUco marker detection, and path planning (A*).\n\nImage Processing: Uses the OpenCV library to process video frames from the robot's camera and extract spatial information.\n\nCommunication Management: Handles communication with the robot (via Serial or Network) and the C# controller (via Sockets).\n\nController Application (C# WPF):\n\nUser Interface (UI): Provides a graphical dashboard to display the topological map, live video stream, robot status, and system messages.\n\nServer Communication: Sends user commands (e.g., start exploration, set destination) to the server and displays incoming data (e.g., map updates).\n\nRobot (Hardware):\n\nA mobile platform (RC car) equipped with a camera and a microcontroller (like an ESP32 or Raspberry Pi) to execute movement commands received from the server.\n\n💻 Tech Stack\nServer-Side:\n\nLanguage: Python 3\n\nLibraries:\n\nOpenCV-Python: For all computer vision tasks and ArUco marker detection.\n\nNumPy: For numerical and matrix operations.\n\npyserial: For serial communication with the robot's hardware.\n\nsocket: For network communication with the C# controller.\n\nController-Side:\n\nLanguage: C#\n\nFramework: .NET 8 with WPF for the graphical user interface.\n\nLibraries:\n\nNewtonsoft.Json: For serializing and deserializing JSON data exchanged with the server.\n\n🛠️ Setup and Installation\nFollow these steps to get the project running:\n\nPrerequisites\nPython 3.8 or newer\n\n.NET 8 SDK\n\nVisual Studio 2022\n\n1. Setting up the Python Server\nBash\n\n# 1. Clone the repository\ngit clone https://github.com/alinekoeerad/Self-driving-RC-car.git\ncd Self-driving-RC-car/Server\n\n# 2. Create and activate a virtual environment\npython -m venv venv\n# On Windows:\n# venv\\Scripts\\activate\n# On macOS/Linux:\n# source venv/bin/activate\n\n# 3. Install the dependencies\npip install -r requirements.txt\n2. Setting up the C# Controller\nOpen the Controller/Controller.sln solution file with Visual Studio 2022.\n\nWait for Visual Studio to restore all the required NuGet packages.\n\nBuild the project (from the menu, select Build > Build Solution).\n\n🚀 How to Use\nRun the Server: First, start the Python server.\n\nBash\n\n# From the Server directory\npython main_server.py\nThe server will now wait for connections from the controller and the robot.\n\nRun the Controller: Launch the controller application from Visual Studio (by pressing F5) or by running the executable file located in the bin/Debug folder.\n\nStart the Operation:\n\nConnect to the server from the controller application.\n\nBegin the Autonomous Exploration process. The robot will start moving through the environment, and the map will be drawn live in the application.\n\nOnce the exploration is complete, you can select a destination by clicking on one of the nodes on the map.\n\nThe system will calculate the shortest path, and the robot will autonomously navigate to the selected destination.\n\n👤 Author\nAli Nekoee Rad\n\nGitHub\n\nLinkedIn\n\nThis project was submitted as a Bachelor of Science thesis in Computer Engineering Of Zanjan University, under the supervision of Sajad Haghzad Klidbary, Ph.D., in September 2025.\n	github	2026-12-19 13:30:16.715271+00	t		Live Demo	f	Request Demo Access	t	ltr
11e0f290-eb50-4c3c-85c5-181636e7874b	grafana-monitoring	Grafana Monitoring		hosted_app	private		http://grafana.localhost	pth-grafana	f	[]		2026-12-07 19:00:19.969473+00	2026-12-07 21:14:43.602832+00		manual	\N	f		Live Demo	f	Request Demo Access	t	ltr
6da4ed92-103f-48bd-9961-a0604acdbc6a	devtwitter-ai	DevTwitter AI	Multimodal Persian/English RAG Knowledge Assistant for the @DevTwitter Telegram channel archive	hosted_app	public		/apps/devtwitter	pth-app-devtwitter	f	["Python", "LLM", "Multimodal RAG", "Hybrid Search", "Reranking", "Telegram"]	https://github.com/alinekoeerad/devtwitter-ai	2026-12-19 12:13:10.887761+00	2026-12-19 14:01:39.297788+00	<p align="center">\n  <a href="https://github.com/alinekoeerad/devtwitter-ai/blob/main/README.md"><img src="https://img.shields.io/badge/English-Active-0284c7?style=for-the-badge" alt="English" /></a>\n  <a href="https://github.com/alinekoeerad/devtwitter-ai/blob/main/README.fa.md"><img src="https://img.shields.io/badge/%D9%81%D8%A7%D8%B1%D8%B3%DB%8C-Switch-1e293b?style=for-the-badge" alt="نسخه فارسی" /></a>\n</p>\n\n<div align="center">\n  <img src="https://raw.githubusercontent.com/alinekoeerad/devtwitter-ai/main/docs/assets/devtwitter-logo.jpg" alt="DevTwitter Logo" width="130" />\n  <h1>DevTwitter AI</h1>\n  <p><strong>Multimodal, Bilingual (Persian/English) RAG Knowledge Assistant for the @DevTwitter Archive</strong></p>\n\n  <p>\n    <img src="https://img.shields.io/badge/Python-3.11+-0284c7?style=for-the-badge&logo=python&logoColor=white" alt="Python" />\n    <img src="https://img.shields.io/badge/FastAPI-Async-0ea5e9?style=for-the-badge&logo=fastapi&logoColor=white" alt="FastAPI" />\n    <img src="https://img.shields.io/badge/Qdrant-Hybrid%20Search-1e293b?style=for-the-badge" alt="Qdrant" />\n    <img src="https://img.shields.io/badge/fastembed-E5--Large-0369a1?style=for-the-badge" alt="fastembed" />\n    <img src="https://img.shields.io/badge/Next.js-15%20RTL-0f172a?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js" />\n    <img src="https://img.shields.io/badge/aiogram-v3%20Bot-0284c7?style=for-the-badge&logo=telegram&logoColor=white" alt="aiogram" />\n    <img src="https://img.shields.io/badge/Docker-Ready-1e293b?style=for-the-badge&logo=docker&logoColor=white" alt="Docker" />\n  </p>\n</div>\n\n> [!NOTE]\n> Powered by the public archive of **"DevTwitter | توییت برنامه نویسی"** ([@DevTwitter](https://t.me/DevTwitter)) published at [`DevTwitter/devtwitter-data`](https://github.com/DevTwitter/devtwitter-data). Attribution is presented in dedicated UI & bot sections rather than repeated in every chat reply.\n\n---\n\n## Core Capabilities\n\n| Capability | Description |\n| :--- | :--- |\n| **Zero-Cost Local Embeddings** | Computes Dense vectors locally on CPU via `fastembed` (`intfloat/multilingual-e5-large`, `passage_embed` / `query_embed`) alongside `Qdrant/bm25` sparse vectors—zero embedding API cost or TPM limits. |\n| **Smart Media & Offline GPU Backfill** | Skips GIFs/stickers by default, prioritizes short-caption OCR, extracts video via `ffmpeg` audio + keyframes, and bridges free Kaggle/Colab GPUs (`faster-whisper` + `Qwen2.5-VL-7B`) via `media_cache_io.py`. |\n| **Bilingual Hybrid Search & Intent Routing** | Single-call provider-agnostic LLM (`gemini-2.5-flash` + `gemini-3.5-flash-lite` with `404` fallback, or Groq/OpenRouter `:free`) for `retrieve` \\| `history_only` \\| `chitchat` routing, concurrent Dense+BM25 encoding, RRF fusion, and calibrated Cross-Encoder Reranking. |\n| **Reply Threads, Quota & Server Sessions** | Links `reply_to_message_id` and `child_reply_ids` / `is_dirty` bidirectionally; persists multi-turn sessions strictly server-side (`UUIDv4` for Web, `X-Bot-Secret` for Telegram) with `slowapi` rate limiting, per-IP daily quota (`DailyQuotaModel`), and transient BYOK (`X-Gemini-Api-Key`). |\n| **Verified Streaming & Dual-Channel UI** | Streaming Citation State Machine prevents unverified `[Post #ID]` leaks; serves a Next.js 15 Persian RTL Web App (port `3010:3000`, theme-matched Dark/Light logos, dynamic multi-year `FilterBar`, live popular questions, `<img>` guard) and an `aiogram` v3 Telegram Bot (live SSE streaming, HTML `<blockquote>` tables, dynamic `/start` popular questions, multi-year `/year`, `/api` transient BYOK + quota, `/model` live selector, `/new`). |\n\n---\n\n## High-Level Pipeline Overview\n\n```mermaid\nflowchart LR\n    classDef src fill:#0f172a,stroke:#38bdf8,color:#f8fafc\n    classDef proc fill:#0c4a6e,stroke:#0284c7,color:#f0f9ff\n    classDef store fill:#1e293b,stroke:#0ea5e9,color:#f8fafc\n    classDef ui fill:#0369a1,stroke:#7dd3fc,color:#ffffff\n\n    GH["GitHub JSON, Media CDN & Offline GPU"]:::src --> ING["Smart Extractors + SSRF Guard + Local E5/BM25"]:::proc\n    ING --> CACHE["SQLite (WAL) + Qdrant Server (devtwitter_multilingual_e5_large)"]:::store\n    CACHE --> RAG["Intent Router + Hybrid RRF + Rerank Gate + Citation Stream Guard"]:::proc\n    RAG --> WEB["Next.js 15 RTL Web UI (Port 3010, UUIDv4, BYOK)"]:::ui\n    RAG --> BOT["Telegram Bot (aiogram v3 + SSE + X-Bot-Secret)"]:::ui\n```\n\n---\n\n## Quick Start & Full Archive Backfill\n\n- **Docker Compose (4 services):** `docker compose up -d --build` (Web UI on `http://localhost:3010`, FastAPI on `http://localhost:8000`, Qdrant on `127.0.0.1:6333`, Telegram Bot polling). For running the frontend outside Docker (`npm run dev` on port `3010`), copy `frontend/.env.local.example` (`NEXT_PUBLIC_API_URL=http://localhost:8000`).\n- **Zero-Cost Full 6-Year Backfill (`2020–2025`):** Run `notebooks/colab_full_backfill.ipynb` on Google Colab T4 GPU (with per-year Google Drive auto-checkpointing), then restore locally in seconds via `python -m scripts.restore_from_colab --bundle path/to/devtwitter_backfill_bundle.zip` (`10,050` posts, `4,298` cached web extractions, `14,040` Qdrant points). For optional zero-cost GPU media backfill, use `notebooks/colab_offline_media_gpu.ipynb` alongside `scripts/media_cache_io.py`.\n- **Tests & CI:** `38` `pytest` unit tests + Next.js production build verified via `.github/workflows/ci.yml`.\n\n---\n\n## Documentation Index\n\n| Document | Focus | Link |\n| :--- | :--- | :--- |\n| **Product Requirements (PRD)** | Use cases, branding & attribution rules, functional scope, evaluation targets | [docs/PRD.md](https://github.com/alinekoeerad/devtwitter-ai/blob/main/docs/PRD.md) |\n| **System Architecture** | Mermaid system & query-time RAG pipelines, API contract, observability | [docs/ARCHITECTURE.md](https://github.com/alinekoeerad/devtwitter-ai/blob/main/docs/ARCHITECTURE.md) |\n| **Tech Stack & Standards** | Approved libraries, directory tree, concurrency rules, `.env.example` | [docs/TECH_STACK.md](https://github.com/alinekoeerad/devtwitter-ai/blob/main/docs/TECH_STACK.md) |\n| **Data Schema & Extraction** | Telegram JSON schema, offline GPU backfill, `EnrichedPost`, chat memory | [docs/DATA_SCHEMA.md](https://github.com/alinekoeerad/devtwitter-ai/blob/main/docs/DATA_SCHEMA.md) |\n| **Implementation Plan** | 5-phase roadmap, unit tests, corpus backfill & verification checkpoints | [docs/IMPLEMENTATION_PLAN.md](https://github.com/alinekoeerad/devtwitter-ai/blob/main/docs/IMPLEMENTATION_PLAN.md) |\n| **Agent Engineering Guide** | Non-negotiable invariants, security constraints & execution order | [AGENTS.md](https://github.com/alinekoeerad/devtwitter-ai/blob/main/AGENTS.md) |\n	github	2026-12-19 12:13:12.502069+00	t		Live Demo	t	Request AI Demo	t	ltr
f0c264ba-c93c-43c1-810d-a5a157e06b91	baba-khorram-honey	Baba Khorram Honey Store	Full-stack e-commerce web application for Baba Khorram Honey featuring product catalog management, ordering workflows, and backend database architecture.	hosted_app	public				f	["Python", "Django", "PostgreSQL", "HTML & CSS", "Full-Stack"]	https://github.com/alinekoeerad/baba-khorram-honey	2026-12-19 13:27:53.928069+00	2026-12-19 21:29:26.635829+00	# 🍯 وب‌سایت و سامانه مدیریت محتوای عسل باباخُرم (Persian Honey Brand Website + CMS)\n\nیک پلتفرم فروشگاهی و سامانه اختصاصی مدیریت محتوا (CMS) با طراحی مدرن ایرانی (RTL)، ساخته شده با **Next.js 16 (App Router)**، **React 19**، **TypeScript**، **Tailwind CSS v4** و **PostgreSQL**.\n\n---\n\n## 📑 فهرست مطالب\n\n- [درباره پروژه](#-درباره-پروژه)\n- [امکانات فروشگاه عمومی (Storefront)](#-امکانات-فروشگاه-عمومی-storefront)\n- [امکانات پنل مدیریت و CMS (Admin Panel)](#-امکانات-پنل-مدیریت-و-cms-admin-panel)\n- [پشته فناوری (Tech Stack)](#-پشته-فناوری-tech-stack)\n- [ساختار مخزن و ماژول‌ها](#-ساختار-مخزن-و-ماژولها)\n- [راهنمای نصب و راه‌اندازی سریع](#-راهنمای-نصب-و-راهاندازی-سریع)\n- [اطلاعات حساب کاربری پیش‌فرض مدیر](#-اطلاعات-حساب-کاربری-پیشفرض-مدیر)\n- [تنظیم متغیرهای محیطی (.env)](#-تنظیم-متغیرهای-محیطی-env)\n- [دستورات خط فرمان (Scripts)](#-دستورات-خط-فرمان-scripts)\n- [تست و تضمین کیفیت نرم‌افزار](#-تست-و-تضمین-کیفیت-نرمافزار)\n- [دستورالعمل استقرار در محیط پروداکشن](#-دستورالعمل-استقرار-در-محیط-پروداکشن)\n- [مشارکت و توسعه](#-مشارکت-و-توسعه)\n\n---\n\n## 🌿 درباره پروژه\n\nبرند **«عسل باباخُرم»** با سال‌ها تجربه در زمینه پرورش زنبور عسل و برداشت تخصصی عسل‌های تک‌گل و چندگل ارگانیک در ارتفاعات و مراتع بکر ایران، این وب‌سایت را با هدف عرضه مستقیم و بدون واسطه عسل‌های شناسنامه‌دار، معرفی خواص دارویی در طب سنتی ایرانی، و ساده‌سازی حداکثری فرآیند سفارش‌گیری آنلاین پایه‌گذاری کرده است.\n\nاین سامانه به صورت کاملاً سفارشی و بدون استفاده از وردپرس طراحی شده تا بالاترین سرعت لود، امنیت فوق‌العاده، سئوی استاندارد و سازگاری کامل با زیرساخت‌های اینترنت داخل ایران (پیام‌رسان‌های بله و ایتا، مسیریاب‌های نشان و بلد) را برای مشتریان به ارمغان آورد.\n\n---\n\n## 🛒 امکانات فروشگاه عمومی (Storefront)\n\n1. **طراحی بصری لوکس با تم عسل و شکلات (`#D97706` و `#2B2017`)**:\n   - بهره‌گیری از تایپوگرافی رسمی و خودمیزبان **وزیرمتن (Vazirmatn Variable)** بدون وابستگی به CDN خارجی.\n   - پشتیبانی عمیق از جهت‌بندی راست‌به‌چپ (RTL) با ویژگی‌های منطقی مدرن در Tailwind CSS v4.\n   - لوگوی وکتوری و باکیفیت بهینه‌سازی‌شده برای نمایشگرهای رتینا و موبایل.\n\n2. **کاتالوگ جامع محصولات و دسته‌بندی‌ها**:\n   - معرفی ویژگی‌های تخصصی هر عسل شامل: طبع غذایی، ویتامین‌ها و املاح، فصل و منطقه برداشت، رنگ و بافت، و موارد منع مصرف.\n   - گالری تصاویر بهینه‌شده به همراه انتخابگر هوشمند وزن و بسته‌بندی شیشه‌ای.\n   - نمایش وضعیت زنده موجودی انبار با نشان‌های هشداردهنده بدون برهم‌زدن نظم صفحه.\n\n3. **بانک جامع دستورهای درمانی و ترکیب‌های طب سنتی (Honey Recipes)**:\n   - آموزش تهیه انواع معجون‌ها و نوشیدنی‌های سلامتی بر پایه عسل طبیعی با دستورالعمل گام‌به‌گام.\n   - نمایش محصولات مرتبط با هر دستور جهت سفارش سریع با یک کلیک.\n\n4. **فرآیند ثبت سفارش ۱-کلیکه و بدون اصطکاک (Frictionless 1-Click Checkout)**:\n   - بدون نیاز به ثبت‌نام اجباری، ایجاد رمز عبور یا ورود مراحل دست‌وپاگیر.\n   - مشتری صرفاً نام، شماره همراه و آدرس/توضیحات را وارد کرده و با یک کلیک روی **«ثبت نهایی سفارش»** کد پیگیری یکتا (`e.g. 4KDE-7V`) دریافت می‌کند.\n   - اتصال به پیام‌رسان‌های ایرانی و بین‌المللی (بله، ایتا، واتساپ، تلگرام و تماس/پیامک) با پیش‌فاکتور متن‌باز و قالب‌بندی‌شده.\n   - پیوند رمزنگاری‌شده AES-256-GCM برای اشتراک‌گذاری یا مشاهده فاکتور در هر زمان.\n\n5. **موقعیت‌یابی و ناوبری دقیق فروشگاه**:\n   - درج مختصات جغرافیایی دقیق شعبه مرکزی فروشگاه (`35.8339878, 50.9915841`).\n   - دکمه‌های مستقیم مسیریابی در اپلیکیشن‌های **نشان**، **بلد**، **ویز (Waze)** و **گوگل مپس (Google Maps)**.\n\n6. **جستجوی هوشمند سراسری و صندوق ارتباط با ما**:\n   - جستجوی سریع در عنوان، متن و خواص محصولات و مقالات در سرور با محدودسازی نرخ درخواست‌ها.\n   - فرم بازخورد، مشاوره و پیشنهادات مشتریان با تایید اعتبار Zod.\n\n---\n\n## ⚡ امکانات پنل مدیریت و CMS (Admin Panel)\n\n1. **داشبورد مانیتورینگ و آمار عملکرد فروشگاه (Store Monitoring & Analytics)**:\n   - **نمودار میله‌ای روند ثبت سفارشات (۷ روز اخیر)** با ارزش ریالی و میانگین روزانه با SVG خالص و بدون پکیج‌های خارجی.\n   - **نمودار تفکیک وضعیت چرخه سفارشات** (جدید، هماهنگ‌شده، ارسال‌شده، لغو شده).\n   - **جدول رتبه‌بندی ۵ محصول پرفروش** همراه با تعداد ظروف خریداری‌شده و درصد محبوبیت.\n   - **توزیع کانال‌های ارتباطی ترجیحی مشتریان** (بله، ایتا، واتساپ، تلگرام، تماس).\n\n2. **مدیریت سفارشات و تاریخچه دائمی مشتریان**:\n   - مشاهده لیست کامل سفارشات با فیلتر وضعیت و جستجوی کد پیگیری و شماره تلفن.\n   - امکان تغییر وضعیت سفارش به «هماهنگ شده»، «ارسال شده» و «لغو شده» به همراه تغییر تاریخچه.\n   - محافظت در برابر حذف خودکار: سفارشات ثبت‌شده به صورت همیشگی در سیستم حفظ می‌شوند.\n\n3. **سامانه مدیریت محتوای صفحه اصلی (Visual Homepage CMS Builder)**:\n   - امکان افزودن، ویرایش، جابجایی (Sort Order) و غیرفعال‌سازی سکشن‌های مختلف صفحه اصلی.\n   - انتخاب قالب‌های گرافیکی آماده و پیونددهی کنترل‌شده به محصولات یا دستورها.\n\n4. **مدیریت کاتالوگ و انبارداری محصولات و دستورها**:\n   - تعریف محصولات جدید با خواص چندگانه، گزینه‌های وزنی و گالری چندتصویری.\n   - کنترل سریع وضعیت انتشار (منتشرشده، پیش‌نویس، بایگانی) و نشان ویژه (Featured).\n   - عملیات گروهی (Bulk Actions) برای تغییر وضعیت محصولات منتخب.\n\n5. **دیزاین سیستم یکپارچه با زاویه ۹۰ درجه (`rounded-none`)**:\n   - رعایت سخت‌گیرانه لبه‌های شارپ در تمام کارت‌ها، بج‌ها، دکمه‌ها، جداول و مدال‌ها.\n   - هشدارهای با کنتراست بالا (سبز زمردی برای موفقیت و قرمز شفاف برای خطا) مطابق با استاندارد WCAG.\n\n6. **امنیت و مدیریت دسترسی مدیران**:\n   - ورود امن مبتنی بر نشست‌های کوکی رمزگذاری‌شده `HttpOnly`.\n   - هش اختصاصی گذرواژه‌ها با الگوریتم قدرتمند Argon2id و Fallback خودکار به Scrypt.\n   - امکان ایجاد و حذف مدیران با **حفاظت دائم از حساب کاربری مدیر کل اصلی** (`admin@honey.ir`).\n   - ثبت وقایع و لاگ امنیتی (Audit Log) برای کلیه فعالیت‌های ثبت، ویرایش و حذف در پنل.\n\n---\n\n## 🛠 پشته فناوری (Tech Stack)\n\n| حوزه | ابزار / فناوری | نسخه / توضیحات |\n| --- | --- | --- |\n| **فریم‌ورک اصلی** | Next.js | 16.4.0 (App Router, Server Actions) |\n| **موتور رندرینگ** | React | 19.0.0 (Server Components by default) |\n| **زبان برنامه‌نویسی** | TypeScript | 7.0.2 با استانداردهای سخت‌گیرانه `strict: true` |\n| **سیستم استایل** | Tailwind CSS | v4.3.3 با استفاده از `@theme` و ساختار منطقی RTL |\n| **پایگاه داده** | PostgreSQL | Prisma ORM 5.x با لایه اختصاصی JSON Fallback برای توسعه آفلاین |\n| **اعتبارسنجی** | Zod | اعتبارسنجی مقادیر فرم‌ها و متغیرهای محیطی |\n| **مدیریت وضعیت کلاینت** | Zustand | مدیریت سبد خرید با ماندگاری در LocalStorage |\n| **آیکون‌ها** | Lucide React | آیکون‌های وکتوری مدرن و سبک |\n| **تست و آزمون** | Vitest & Playwright | ۱۳۵ تست واحد موفق + تست‌های دودویی E2E در مرورگرهای دسکتاپ و موبایل |\n| **امنیت کلمه عبور** | @node-rs/argon2 | هش پیشرفته گذرواژه‌ها با پشتیبانی از ساب‌روتین بومی |\n\n---\n\n## 📁 ساختار مخزن و ماژول‌ها\n\n```text\n├── data/\n│   └── seed/                  # داده‌های اولیه محصولات، تنظیمات، مدیران و سفارشات\n├── prisma/\n│   └── schema.prisma          # مدل‌های داده‌ای، روابط و نمایه‌های دیتابیس\n├── public/\n│   ├── fonts/                 # فونت خودمیزبان وزیرمتن متغیر (Vazirmatn)\n│   └── images/                # آیکون‌ها، تصاویر محصول و نشان تجاری\n├── src/\n│   ├── app/\n│   │   ├── (public)/          # صفحات عمومی فروشگاه (خانه، محصولات، دستورها، سبد خرید، تماس)\n│   │   ├── admin/             # پنل مدیریت اختصاصی و مسیرهای لاگین و پیش‌نمایش\n│   │   └── api/               # اندپوینت‌های وب‌هوک و آپلود مدیا\n│   ├── components/\n│   │   ├── admin/             # کامپوننت‌های پنل مدیریت (فرم‌ها، آپلودر، هشدارها، جداول)\n│   │   ├── public/            # کامپوننت‌های ویترین فروشگاه (سبد خرید، هدر، منو، نقشه)\n│   │   └── ui/                # کامپوننت‌های پایه رابط کاربری (دکمه‌ها، ورودی‌ها)\n│   ├── content/               # متن‌های ثابت فارسی و عبارات رابط کاربری (ui-strings.fa.ts)\n│   ├── lib/                   # ابزارهای کمکی، کلیپ‌بورد، اعتبار سنجی محیطی Zod\n│   └── server/\n│       ├── actions/           # توابع Next.js Server Actions برای جهش داده‌ها\n│       ├── auth/              # احراز هویت، نشست‌ها و رمزنگاری گذرواژه‌ها\n│       ├── db/                # کلاینت پایگاه داده و لایه همگام‌ساز فایل/دیتابیس\n│       ├── queries/           # توابع واکشی داده برای رندر سروری\n│       └── services/          # سرویس‌های سفارشات، ممیزی، سئو، تنظیمات و وب‌هوک‌ها\n├── tests/\n│   ├── unit/                  # تست‌های واحد Vitest (اعتبارسنجی، محاسبات قیمت، امنیت)\n│   └── e2e/                   # سناریوهای آزمون E2E با Playwright\n└── uploads/                   # محل ذخیره‌سازی تصاویر آپلودشده فروشگاه\n```\n\n---\n\n## 🚀 راهنمای نصب و راه‌اندازی سریع\n\n### پیش‌نیازها\n\n- **Node.js**: نسخه 22.12.0 به بالا (نسخه پیشنهادی: Node.js 24 LTS)\n- **pnpm**: نسخه 9 به بالا (`npm i -g pnpm`)\n- **Docker** (اختیاری جهت اجرای محلی دیتابیس PostgreSQL)\n\n### مراحل راه‌اندازی\n\n1. **کلون کردن مخزن**:\n\n   ```bash\n   git clone https://github.com/your-username/honey-website.git\n   cd honey-website\n   ```\n\n2. **نصب وابستگی‌ها**:\n\n   ```bash\n   pnpm install --frozen-lockfile\n   ```\n\n3. **تنظیم فایل پیکربندی محیطی**:\n\n   ```bash\n   cp .env.example .env.local\n   ```\n\n   *(مقادیر داخل `.env.local` را در صورت تمایل تنظیم کنید)*\n\n4. **راه‌اندازی پایگاه داده (اختیاری)**:\n\n   پروژه دارای یک لایه دیتابیس هوشمند بدون وقفه است که حتی بدون نیاز به اجرای PostgreSQL می‌تواند داده‌ها را از `data/seed` بخواند و ذخیره کند. اما برای اتصال به PostgreSQL از طریق داکر می‌توانید اجرا کنید:\n\n   ```bash\n   docker compose -f docker-compose.dev.yml up -d\n   pnpm prisma db push\n   ```\n\n5. **اجرای سرور توسعه**:\n\n   ```bash\n   pnpm dev\n   ```\n\n   اکنون وب‌سایت در آدرس [http://localhost:3000](http://localhost:3000) و پنل مدیریت در آدرس [http://localhost:3000/admin](http://localhost:3000/admin) در دسترس است.\n\n---\n\n## 🔐 اطلاعات حساب کاربری پیش‌فرض مدیر\n\n- **آدرس ورود به پنل**: `http://localhost:3000/admin/login`\n- **نام کاربری / ایمیل**: `admin@honey.ir`\n- **کلمه عبور**: `Admin@123456`\n\n---\n\n## ⚙ تنظیم متغیرهای محیطی (.env)\n\n| متغیر | ضرورت | توضیح | مقدار نمونه |\n| --- | --- | --- | --- |\n| `DATABASE_URL` | الزامی برای پروداکشن | رشته اتصال به دیتابیس PostgreSQL | `postgresql://postgres:pass@localhost:5432/honey_db` |\n| `SITE_URL` | الزامی | آدرس اصلی دامنه سایت برای سئو و متادیتا | `http://localhost:3000` یا `https://honey.ir` |\n| `ORDER_LINK_SECRET` | الزامی | کلید امنیتی ۳۲ کاراکتری جهت رمزگذاری پیوندهای سفارش | یک رشته رندوم ۳۲ حرفی |\n| `UPLOAD_DIR` | اختیاری | مسیر ذخیره فایل‌ها و تصاویر آپلودشده | `./uploads` |\n| `BALE_BOT_TOKEN` | اختیاری | توکن ربات بله جهت دریافت نوتیفیکیشن سفارشات | `123456:ABC-DEF...` |\n| `BALE_CHAT_ID` | اختیاری | شناسه کانال یا پی‌وی مدیر در بله | `12345678` |\n| `EITAA_BOT_TOKEN` | اختیاری | توکن وب‌سرویس ایتا یار | `bot123456...` |\n| `EITAA_CHAT_ID` | اختیاری | شناسه دریافت‌کننده در ایتا | `user_or_channel_id` |\n\n---\n\n## 📜 دستورات خط فرمان (Scripts)\n\n| دستور | کارکرد |\n| --- | --- |\n| `pnpm dev` | راه‌اندازی سرور توسعه در حالت زنده |\n| `pnpm build` | کامپایل پروژه برای محیط پروداکشن |\n| `pnpm start` | اجرای نسخه کامپایل‌شده پروداکشن |\n| `pnpm typecheck` | بررسی کامل تطابق قوانین تایپ‌اسکریپت (`tsc --noEmit`) |\n| `pnpm test` | اجرای آزمون‌های واحد Vitest |\n| `pnpm test:e2e` | اجرای سناریوهای کامل مرورگری Playwright |\n| `pnpm check` | بررسی همه‌جانبه سیستم: تست، تایپ‌چک، لینت و بیلد |\n| `pnpm prisma studio` | باز کردن پنل بصری مدیریت مستقیم رکوردهای دیتابیس |\n\n---\n\n## 🧪 تست و تضمین کیفیت نرم‌افزار\n\nپروژه دارای ۱۵ سوئیت تست واحد مجزا با **۱۳۵ تست خودکار** است که کلیه عملکردهای حساس زیر را اعتبارسنجی می‌کنند:\n\n- اعتبارسنجی اقلام سبد خرید و ممانعت از ارسال قیمت‌های دستکاری‌شده به سرور.\n- رمزنگاری متقارن AES-256-GCM پیوندهای به اشتراک‌گذاری سفارش.\n- بررسی الگوریتم‌های هشینگ گذرواژه (Argon2id و Scrypt).\n- کنترل نرخ درخواست‌های جستجو و امنیت متغیرهای محیطی با Zod.\n\nبرای اجرای کلیه آزمون‌ها:\n\n```bash\npnpm test\n```\n\n---\n\n## 🌐 دستورالعمل استقرار در محیط پروداکشن\n\nجهت استقرار در سرورهای ابری (آروان، پارس‌پک، هاست‌ایران) یا پلتفرم‌های ابری (لیارا - Liara):\n\n1. **مشخصات سرور پیشنهادی**:\n   - پردازنده: ۲ الی ۴ هسته\n   - حافظه رم: حداقل ۴ گیگابایت (جهت بیلد سریع Next.js بدون خطای کمبود حافظه)\n   - فضای دیسک: حداقل ۲۰ گیگابایت NVMe SSD\n   - سیستم‌عامل: Ubuntu 22.04 LTS / 24.04 LTS\n\n2. **گام اول: تولید کلیدهای امنیتی تصادفی**:\n\n   ```bash\n   pnpm generate:secrets\n   ```\n\n3. **گام دوم: تنظیم فایل `.env.production`**:\n\n   فایل `.env.production.example` را کپی کرده و متغیرهای آن را بر اساس دامنه و کلیدهای تولیدشده پر کنید:\n\n   ```bash\n   cp .env.production.example .env.production\n   nano .env.production\n   ```\n\n4. **گام سوم: استقرار کامل و آماده‌به‌کار با Docker Compose**:\n\n   پروژه دارای فایل ارکستراسیون تولیدی `docker-compose.prod.yml` است که وب‌سرور و پایگاه‌داده PostgreSQL را به همراه Volume پایدار برای تصاویر (`/app/uploads`) اجرا می‌کند:\n\n   ```bash\n   docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build\n   ```\n\n5. **گام چهارم: اعمال مایگریشن‌های دیتابیس (یک‌بار پس از بالا آمدن دیتابیس)**:\n\n   ```bash\n   docker compose -f docker-compose.prod.yml exec web npx prisma migrate deploy\n   ```\n\n   *(اختیاری) جهت درون‌ریزی داده‌های پیش‌فرض و مدیر اصلی:*\n\n   ```bash\n   docker compose -f docker-compose.prod.yml exec web node scripts/seed.mjs\n   ```\n\n6. **تنظیم Nginx Reverse Proxy و گواهی رایگان SSL (Certbot)**:\n\n   ```nginx\n   server {\n       server_name yourdomain.ir www.yourdomain.ir;\n\n       # پروکسی مستقیم تصاویر آپلودشده از ولوم سرور جهت حداکثر بازدهی\n       location /uploads/ {\n           alias /var/lib/docker/volumes/honey_uploads_data/_data/;\n           expires 1y;\n           add_header Cache-Control "public, max-age=31536000, immutable";\n           add_header X-Content-Type-Options "nosniff";\n       }\n\n       location / {\n           proxy_pass http://localhost:3000;\n           proxy_http_version 1.1;\n           proxy_set_header Upgrade $http_upgrade;\n           proxy_set_header Connection 'upgrade';\n           proxy_set_header Host $host;\n           proxy_set_header X-Real-IP $remote_addr;\n           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\n           proxy_set_header X-Forwarded-Proto $scheme;\n       }\n   }\n   ```\n\n---\n\n## 🍯 مشارکت و توسعه\n\nتوسعه‌داده‌شده با افتخار برای برند **عسل باباخُرم**. تمامی حقوق مادی و معنوی برای صاحب نشان محفوظ است.\nجهت گزارش باگ یا پیشنهاد قابلیت جدید، لطفاً یک Issue جدید ثبت فرمایید.\n	github	2026-12-19 13:30:06.216734+00	t		Live Demo	t	Request Admin Demo	t	rtl
\.


--
-- Data for Name: recruiter_passes; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.recruiter_passes (id, label, token_hash, allowed_service_ids, max_uses, used_count, expires_at, is_revoked, created_at) FROM stdin;
24c2f5d2-c87e-46e5-931b-4b52e84028a6	Resume-2026	70106da58131be20d591b16c4a957be819ae48423bcfff0d4c7a78366908d9a9	[]	25	3	2026-12-21 20:04:33.800145+00	f	2026-12-07 20:04:33.801691+00
9ce5ad6e-76fb-44e7-b3c1-1dd66045ced8	tet (Baba Khorram Honey Store)	e9bb3e6ad23f0d1bb780f54e74c4bfbc7649ee76cc4105a0f6edc496a21b757e	["f0c264ba-c93c-43c1-810d-a5a157e06b91"]	15	2	2026-12-26 21:14:52.645064+00	f	2026-12-19 21:14:52.645743+00
\.


--
-- Data for Name: schema_migrations; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.schema_migrations (version, applied_at) FROM stdin;
001_sprint1_auth_and_users.sql	2026-12-07 18:04:18.656723+00
002_sprint2_file_server.sql	2026-12-07 18:39:12.513007+00
003_sprint3_services_and_acl.sql	2026-12-07 18:52:45.30297+00
004_sprint4_monitoring_and_backups.sql	2026-12-07 19:12:45.891202+00
005_v2_hub_quotas_recruiter_secrets.sql	2026-12-07 19:57:51.776645+00
006_v3_portfolio_cms.sql	2026-12-07 20:26:00.838395+00
007_offsite_backup_columns.sql	2026-12-11 08:17:08.938276+00
008_project_pages_and_github_readme.sql	2026-12-18 18:03:46.919922+00
009_portfolio_enhancements_and_content.sql	2026-12-19 13:27:53.928069+00
010_project_actions_and_access_requests.sql	2026-12-19 14:01:39.297788+00
011_portfolio_brand_logo.sql	2026-12-19 14:14:29.857644+00
012_garage_blog_and_featured_projects.sql	2026-12-19 16:30:37.281357+00
013_garage_file_attachments_and_cpu_post.sql	2026-12-19 16:59:48.396654+00
013_garage_file_attachments.sql	2026-12-19 20:59:16.074458+00
014_text_direction_support.sql	2026-12-19 21:26:50.357646+00
015_portfolio_theme_colors.sql	2026-12-20 09:32:39.868597+00
\.


--
-- Data for Name: service_acl; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.service_acl (id, service_id, user_id, permission, created_at) FROM stdin;
8ecfcc8e-3856-454b-a56b-603c35c90702	66c328b8-2f8e-4136-b76e-b71d271410a4	1b42f14a-f120-4880-a5fc-6f95eed79c73	execute	2026-12-07 20:07:43.935314+00
\.


--
-- Data for Name: service_secrets; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.service_secrets (id, service_id, env_key, encrypted_value, updated_at) FROM stdin;
\.


--
-- Data for Name: system_settings; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.system_settings (key, value_json, category, updated_at) FROM stdin;
telegram_report_interval_minutes	30	telegram	2026-12-07 19:12:45.891202+00
audit_retention_days	180	security	2026-12-07 19:12:45.891202+00
telegram_status_message_id	29	telegram	2026-12-11 08:48:10.107075+00
\.


--
-- Data for Name: user_recovery_codes; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.user_recovery_codes (id, user_id, code_hash, is_used, used_at, created_at) FROM stdin;
e5990212-54e3-4a6b-a213-f0152940af28	20eae5b8-0c79-482f-8234-5c3b2ed27169	bb7872c76aebbb0b24982b642a030141c6ca0232cfc5b530514df0f18d64a8cd	f	\N	2026-12-07 18:29:36.730533+00
fa2f43bd-50c3-4a55-95f5-242f8f51ae9f	20eae5b8-0c79-482f-8234-5c3b2ed27169	7f28657a5dc3f6118985fd09860eb28930fd019506fdc93585ff9535a30d37a9	f	\N	2026-12-07 18:29:36.730533+00
4178cec1-75ca-4c4e-8d47-c69e8e11e1a9	20eae5b8-0c79-482f-8234-5c3b2ed27169	5330a2a55e2986af951c0906d14a5e89a6cbe8ed96cdcc6d8814848de4edf6a3	f	\N	2026-12-07 18:29:36.730533+00
9e921a75-d7f1-48ca-894f-22bf14d52fa0	20eae5b8-0c79-482f-8234-5c3b2ed27169	5e57bc08b1cb51cb55643edc14513b2212032a3277300c4d51f0102b9f3ab641	f	\N	2026-12-07 18:29:36.730533+00
19422469-f21e-4e94-bf08-49101f9d8316	20eae5b8-0c79-482f-8234-5c3b2ed27169	9563c0d3c74a9c314039c05336cb235c8f32da3df57a4b235e499a2555c8b0b7	f	\N	2026-12-07 18:29:36.730533+00
d7533971-f97d-4345-ad24-5800adaa9071	20eae5b8-0c79-482f-8234-5c3b2ed27169	fc01f9351238efeb7f4c90b1ed0e78cdaaf31192d44f47b752bee03978af9b35	f	\N	2026-12-07 18:29:36.730533+00
1f132246-bbd9-4498-9053-9acc80d73c79	20eae5b8-0c79-482f-8234-5c3b2ed27169	98f121eb8e8e3fb1da586e189717ef494860c6fe26376d3f050166be66e817ba	f	\N	2026-12-07 18:29:36.730533+00
4eb0d4c3-a57f-4403-965b-6e11a9a6090a	20eae5b8-0c79-482f-8234-5c3b2ed27169	b9b421cc701586be4906d59bd299d33e35484188a561e2eb669f5a06910d668d	f	\N	2026-12-07 18:29:36.730533+00
45d6a547-d665-43cd-a48e-496c0936eefa	20eae5b8-0c79-482f-8234-5c3b2ed27169	cc1544df137d93a639a64f1553483bb2aea10bd97630fd320316b53e7bf2b624	f	\N	2026-12-07 18:29:36.730533+00
cd3991e0-87f0-4d2c-89cf-975235a841df	20eae5b8-0c79-482f-8234-5c3b2ed27169	562580d350881f2950361eb7cc29abe1bb6f32b338018b6d071ba742f7f32d9f	f	\N	2026-12-07 18:29:36.730533+00
\.


--
-- Data for Name: user_sessions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.user_sessions (id, user_id, token_hash, ip_address, user_agent, expires_at, is_revoked, created_at) FROM stdin;
92d8c8c2-c143-42b9-80d1-c86e5cae1478	1b42f14a-f120-4880-a5fc-6f95eed79c73	edff6f11e7bea93bfbb53920b785c41060c3b0bab32bbe4257e48be41cbe97ed	172.21.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-12-08 18:44:53.332555+00	f	2026-12-07 18:44:53.333172+00
44d3a2b0-7e26-41c7-873e-ceeddfb9ad4d	20eae5b8-0c79-482f-8234-5c3b2ed27169	59d43a663094856a760bba147e367716b1be8d1adccd1c78dbb2416edf5e0a1c	172.21.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-12-08 18:29:36.762129+00	t	2026-12-07 18:29:36.765291+00
79661f90-7572-4e0f-8909-57eda1efc41a	20eae5b8-0c79-482f-8234-5c3b2ed27169	ee9b8e3f524c64ec4e8b02b00a1a2ee510fbddceccbdc05f903ab6f8cab26488	172.21.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-12-08 20:05:58.139725+00	f	2026-12-07 20:05:58.141257+00
610579fb-2920-4d0c-904e-ba9a572570fc	20eae5b8-0c79-482f-8234-5c3b2ed27169	09893cf74107f286ab5d1128f6f2f0a6d9ec6bde7e04936ab84b310145f355ec	172.21.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36	2026-12-11 18:37:07.896863+00	f	2026-12-10 18:37:07.903171+00
9421e79e-2c13-479f-a305-efbbe64164f8	20eae5b8-0c79-482f-8234-5c3b2ed27169	5a74da19c2e60c6e88a31fe7fee26b699de0c79fc5cf6bcef009f9500a6c4d6d	172.21.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36	2026-12-19 16:49:39.585954+00	f	2026-12-18 16:49:39.59094+00
b5429763-5f15-4f7e-948c-138f279b3bb5	1b42f14a-f120-4880-a5fc-6f95eed79c73	19ef8168341faae710bf20b11331d0a4eb5f41dc8e3b2de5ff8bb628ccf1e04f	172.21.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36	2026-12-19 17:14:13.248239+00	f	2026-12-18 17:14:13.248941+00
244864dc-3880-40d3-a2ba-4195450e4c72	20eae5b8-0c79-482f-8234-5c3b2ed27169	fafe4f7040f5e73cee94e3e79f7eead3d6365ec0cd470be9631c57344138d524	172.21.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36	2026-12-20 17:04:52.990415+00	f	2026-12-19 17:04:52.993182+00
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.users (id, email, password_hash, role, totp_secret_enc, totp_enabled, is_active, created_at, updated_at) FROM stdin;
20eae5b8-0c79-482f-8234-5c3b2ed27169	admin@localhost	$argon2id$v=19$m=65536,t=3,p=2$goo1eY/ubsi5xiXQfsK8/w$Yttq9TfuYGQQV/quXwreu2PIh8Sp8+QIVEwfsigf2o4	admin	iHyX1XltEEKgupNKmyOZnX895n2Ibv6gJsFTInrdm6rlGeeJppghKjT+LjEK7Bj/DPbAi44afvq1UNox	t	t	2026-12-07 18:04:19.269015+00	2026-12-07 18:29:36.730533+00
1b42f14a-f120-4880-a5fc-6f95eed79c73	client@companey	$argon2id$v=19$m=65536,t=3,p=2$D+gTB62m/KhtuvWd7154oA$Nz82z6x2ZS7f6CmDpuvj7obdI79aw4J3IpLlfbrLmKA	user	\N	f	t	2026-12-07 18:31:28.618732+00	2026-12-07 18:44:49.370954+00
\.


--
-- Name: ai_usage_daily_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.ai_usage_daily_id_seq', 1, false);


--
-- Name: audit_logs_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.audit_logs_id_seq', 300, true);


--
-- Name: access_requests access_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.access_requests
    ADD CONSTRAINT access_requests_pkey PRIMARY KEY (id);


--
-- Name: ai_quotas ai_quotas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_quotas
    ADD CONSTRAINT ai_quotas_pkey PRIMARY KEY (id);


--
-- Name: ai_usage_daily ai_usage_daily_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_usage_daily
    ADD CONSTRAINT ai_usage_daily_pkey PRIMARY KEY (id);


--
-- Name: ai_usage_daily ai_usage_daily_service_id_subject_key_usage_date_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_usage_daily
    ADD CONSTRAINT ai_usage_daily_service_id_subject_key_usage_date_key UNIQUE (service_id, subject_key, usage_date);


--
-- Name: alert_rules alert_rules_metric_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alert_rules
    ADD CONSTRAINT alert_rules_metric_name_key UNIQUE (metric_name);


--
-- Name: alert_rules alert_rules_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alert_rules
    ADD CONSTRAINT alert_rules_pkey PRIMARY KEY (id);


--
-- Name: audit_logs audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (id);


--
-- Name: backup_runs backup_runs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.backup_runs
    ADD CONSTRAINT backup_runs_pkey PRIMARY KEY (id);


--
-- Name: file_acl file_acl_file_id_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.file_acl
    ADD CONSTRAINT file_acl_file_id_user_id_key UNIQUE (file_id, user_id);


--
-- Name: file_acl file_acl_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.file_acl
    ADD CONSTRAINT file_acl_pkey PRIMARY KEY (id);


--
-- Name: files_metadata files_metadata_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.files_metadata
    ADD CONSTRAINT files_metadata_pkey PRIMARY KEY (id);


--
-- Name: files_metadata files_metadata_s3_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.files_metadata
    ADD CONSTRAINT files_metadata_s3_key_key UNIQUE (s3_key);


--
-- Name: garage_media garage_media_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.garage_media
    ADD CONSTRAINT garage_media_pkey PRIMARY KEY (id);


--
-- Name: garage_posts garage_posts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.garage_posts
    ADD CONSTRAINT garage_posts_pkey PRIMARY KEY (id);


--
-- Name: garage_posts garage_posts_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.garage_posts
    ADD CONSTRAINT garage_posts_slug_key UNIQUE (slug);


--
-- Name: portfolio_entries portfolio_entries_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.portfolio_entries
    ADD CONSTRAINT portfolio_entries_pkey PRIMARY KEY (id);


--
-- Name: portfolio_profile portfolio_profile_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.portfolio_profile
    ADD CONSTRAINT portfolio_profile_pkey PRIMARY KEY (id);


--
-- Name: project_media project_media_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project_media
    ADD CONSTRAINT project_media_pkey PRIMARY KEY (id);


--
-- Name: projects_services projects_services_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.projects_services
    ADD CONSTRAINT projects_services_pkey PRIMARY KEY (id);


--
-- Name: projects_services projects_services_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.projects_services
    ADD CONSTRAINT projects_services_slug_key UNIQUE (slug);


--
-- Name: recruiter_passes recruiter_passes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recruiter_passes
    ADD CONSTRAINT recruiter_passes_pkey PRIMARY KEY (id);


--
-- Name: recruiter_passes recruiter_passes_token_hash_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recruiter_passes
    ADD CONSTRAINT recruiter_passes_token_hash_key UNIQUE (token_hash);


--
-- Name: schema_migrations schema_migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.schema_migrations
    ADD CONSTRAINT schema_migrations_pkey PRIMARY KEY (version);


--
-- Name: service_acl service_acl_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_acl
    ADD CONSTRAINT service_acl_pkey PRIMARY KEY (id);


--
-- Name: service_acl service_acl_service_id_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_acl
    ADD CONSTRAINT service_acl_service_id_user_id_key UNIQUE (service_id, user_id);


--
-- Name: service_secrets service_secrets_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_secrets
    ADD CONSTRAINT service_secrets_pkey PRIMARY KEY (id);


--
-- Name: service_secrets service_secrets_service_id_env_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_secrets
    ADD CONSTRAINT service_secrets_service_id_env_key_key UNIQUE (service_id, env_key);


--
-- Name: system_settings system_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.system_settings
    ADD CONSTRAINT system_settings_pkey PRIMARY KEY (key);


--
-- Name: user_recovery_codes user_recovery_codes_code_hash_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_recovery_codes
    ADD CONSTRAINT user_recovery_codes_code_hash_key UNIQUE (code_hash);


--
-- Name: user_recovery_codes user_recovery_codes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_recovery_codes
    ADD CONSTRAINT user_recovery_codes_pkey PRIMARY KEY (id);


--
-- Name: user_sessions user_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_sessions
    ADD CONSTRAINT user_sessions_pkey PRIMARY KEY (id);


--
-- Name: user_sessions user_sessions_token_hash_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_sessions
    ADD CONSTRAINT user_sessions_token_hash_key UNIQUE (token_hash);


--
-- Name: users users_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: idx_access_requests_status_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_access_requests_status_created ON public.access_requests USING btree (status, created_at DESC);


--
-- Name: idx_ai_quotas_unique_subject; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_ai_quotas_unique_subject ON public.ai_quotas USING btree (service_id, subject_type, COALESCE(user_id, '00000000-0000-0000-0000-000000000000'::uuid));


--
-- Name: idx_audit_logs_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_logs_created_at ON public.audit_logs USING btree (created_at DESC);


--
-- Name: idx_file_acl_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_file_acl_user_id ON public.file_acl USING btree (user_id);


--
-- Name: idx_files_metadata_folder_path; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_files_metadata_folder_path ON public.files_metadata USING btree (folder_path);


--
-- Name: idx_garage_media_post_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_garage_media_post_id ON public.garage_media USING btree (post_id, created_at);


--
-- Name: idx_garage_posts_public_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_garage_posts_public_order ON public.garage_posts USING btree (is_published, is_pinned DESC, view_count DESC, published_at DESC);


--
-- Name: idx_service_acl_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_service_acl_user_id ON public.service_acl USING btree (user_id);


--
-- Name: idx_user_sessions_expires_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_sessions_expires_at ON public.user_sessions USING btree (expires_at);


--
-- Name: idx_user_sessions_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_sessions_user_id ON public.user_sessions USING btree (user_id);


--
-- Name: access_requests access_requests_recruiter_pass_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.access_requests
    ADD CONSTRAINT access_requests_recruiter_pass_id_fkey FOREIGN KEY (recruiter_pass_id) REFERENCES public.recruiter_passes(id) ON DELETE SET NULL;


--
-- Name: access_requests access_requests_service_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.access_requests
    ADD CONSTRAINT access_requests_service_id_fkey FOREIGN KEY (service_id) REFERENCES public.projects_services(id) ON DELETE CASCADE;


--
-- Name: ai_quotas ai_quotas_service_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_quotas
    ADD CONSTRAINT ai_quotas_service_id_fkey FOREIGN KEY (service_id) REFERENCES public.projects_services(id) ON DELETE CASCADE;


--
-- Name: ai_quotas ai_quotas_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_quotas
    ADD CONSTRAINT ai_quotas_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: ai_usage_daily ai_usage_daily_service_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_usage_daily
    ADD CONSTRAINT ai_usage_daily_service_id_fkey FOREIGN KEY (service_id) REFERENCES public.projects_services(id) ON DELETE CASCADE;


--
-- Name: audit_logs audit_logs_actor_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_actor_user_id_fkey FOREIGN KEY (actor_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: file_acl file_acl_file_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.file_acl
    ADD CONSTRAINT file_acl_file_id_fkey FOREIGN KEY (file_id) REFERENCES public.files_metadata(id) ON DELETE CASCADE;


--
-- Name: file_acl file_acl_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.file_acl
    ADD CONSTRAINT file_acl_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: files_metadata files_metadata_uploaded_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.files_metadata
    ADD CONSTRAINT files_metadata_uploaded_by_fkey FOREIGN KEY (uploaded_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: garage_media garage_media_post_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.garage_media
    ADD CONSTRAINT garage_media_post_id_fkey FOREIGN KEY (post_id) REFERENCES public.garage_posts(id) ON DELETE CASCADE;


--
-- Name: project_media project_media_service_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project_media
    ADD CONSTRAINT project_media_service_id_fkey FOREIGN KEY (service_id) REFERENCES public.projects_services(id) ON DELETE CASCADE;


--
-- Name: service_acl service_acl_service_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_acl
    ADD CONSTRAINT service_acl_service_id_fkey FOREIGN KEY (service_id) REFERENCES public.projects_services(id) ON DELETE CASCADE;


--
-- Name: service_acl service_acl_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_acl
    ADD CONSTRAINT service_acl_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: service_secrets service_secrets_service_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_secrets
    ADD CONSTRAINT service_secrets_service_id_fkey FOREIGN KEY (service_id) REFERENCES public.projects_services(id) ON DELETE CASCADE;


--
-- Name: user_recovery_codes user_recovery_codes_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_recovery_codes
    ADD CONSTRAINT user_recovery_codes_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: user_sessions user_sessions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_sessions
    ADD CONSTRAINT user_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict A2bbwgzNkIkgjlyBZvUgjBbe2g5T7yZXvb19M3WbHoGp3a3GazC06nroGEGQF3K

