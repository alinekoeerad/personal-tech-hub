# فاز ۴: معماری سیستم و انتخاب تکنولوژی (System Architecture & Tech Stack) — Personal Tech Hub

- **مرحله:** فاز ۴ (معماری سیستم، مدل داده و استک تکنولوژی)
- **وضعیت:** نهایی‌شده (v1.4)
- **تاریخ:** 2026-12-07

---

## ۱. استک تکنولوژی نهایی (Final Tech Stack & ADRs)

| لایه سیستم | تکنولوژی منتخب | دلیل انتخاب (Architecture Decision) |
| --- | --- | --- |
| **Core Backend** | **Go 1.23+** (`chi`, `pgx`, `sqlc`, `goose`) | مصرف RAM بسیار پایین (~15–30MB)، هم‌خوانی بومی با Docker و Traefik، کارایی بالا در `ForwardAuth` و استریم Live Logs، ارزش رزومه‌ای قوی در سیستم‌های زیرساختی |
| **Frontend** | **Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui** | یکپارچگی کامل برای Admin Panel، File Server UI و داشبورد Monitoring؛ و بهترین گزینه از نظر SEO و SSR برای Portfolio انگلیسی (`v3.0`) |
| **Database** | **PostgreSQL 16** | پایداری و یکپارچگی رابطه‌ای برای کاربران، ACLهای دانه‌ای فایل و سرویس، Recruiter Pass و Audit Logs |
| **Cache & Quotas** | **Redis 7** | مدیریت نشست‌ها، Rate Limiting سریع، شمارشگر سهمیه Token/Request برای AI و جلوگیری از تکرار هشدارها |
| **Object Storage** | **Silo (`pgsty/silo` — MinIO Fork, S3-Compatible)** | ذخیره‌سازی استاندارد و Hybrid-ready؛ فورک متن‌باز و فعال MinIO با دانلود/آپلود مستقیم Presigned URL بدون اشغال RAM سرور |
| **API Gateway / Proxy** | **Traefik v3** | کشف خودکار کانتینرها، پشتیبانی بومی از `ForwardAuth` برای SSO، کارکرد ساده روی `*.localhost` و صدور خودکار SSL (Let's Encrypt) روی دامنه |
| **Shared Observability** | **Prometheus + cAdvisor + Node Exporter + Grafana** | پایش ۲۴/۷ سرور و کانتینرها + زیرساخت مشترک متریک و داشبورد برای Micro-Appهای آینده (از جمله ایجنت تست بار LLM) |
| **Docker Control Proxy** | **Tecnativa Docker Socket Proxy** | جلوگیری از دسترسی مستقیم Backend به `docker.sock` و محدودسازی عملیات به دستورات مجاز (Status، Start/Stop/Restart، Logs، Pull/Redeploy) |
| **Load Testing** | **k6** (On-Demand Runner + CI) | به‌عنوان دیمون دائمی در هسته نصب نمی‌شود؛ در تست‌های CI/CD و داخل Micro-App آینده «ایجنت تست بار LLM» اجرا و متریکش به Prometheus/Grafana ارسال می‌شود |

---

## ۲. معماری کلان سیستم (High-Level Architecture)

```mermaid
flowchart TD
    Visitor["Public Visitor (Portfolio Only)"] --> Traefik["Traefik v3 Gateway (TLS + Routing + ForwardAuth)"]
    Recruiter["Recruiter (Resume Pass Token)"] --> Traefik
    AuthUser["Authorized User (Client / Collaborator)"] --> Traefik
    Admin["Owner / Admin (Password + TOTP 2FA)"] --> Traefik

    Traefik -->|"Public & Panel UI"| NextApp["Next.js App (UI + Portfolio v3)"]
    Traefik -->|"/api/* & /internal/auth/verify"| GoCore["Go Core Backend (Auth, ACL, File API, Docker Ops, Telegram Bot)"]
    Traefik -->|"ForwardAuth Verified"| MicroApps["Hosted Micro-Apps (AI Agents, Remote Control, Future k6 LLM Agent)"]
    Traefik -->|"Presigned S3 Stream"| MinIO["MinIO Object Storage"]

    GoCore --> Postgres["PostgreSQL 16 (Users, ACL, Secrets, Audit Logs)"]
    GoCore --> Redis["Redis 7 (Sessions, Rate Limit, AI Quotas)"]
    GoCore --> MinIO
    GoCore -->|"Least-Privilege API"| SocketProxy["Docker Socket Proxy"]
    SocketProxy --> DockerEngine["Docker Engine (VPS)"]

    NodeExp["Node Exporter (Host CPU/RAM/Disk)"] --> Prom["Prometheus"]
    cAdv["cAdvisor (Container Metrics)"] --> Prom
    GoCore -->|"/metrics"| Prom
    MicroApps -->|"On-Demand Metrics (e.g. k6)"| Prom
    Prom --> Grafana["Grafana (Dashboards + Alerting)"]

    GoCore -->|"30m Scheduled Report + Instant Alerts"| Telegram["Telegram Bot API"]
    Grafana -->|"Alert Webhook"| GoCore
```

---

## ۳. جریان‌های کلیدی معماری (Key Sequence Flows)

### ۳.۱ جریان احراز هویت مرکزی (`ForwardAuth`) و کنترل سهمیه AI در Micro-Apps

```mermaid
sequenceDiagram
    participant U as User / Recruiter
    participant T as Traefik v3 Gateway
    participant G as Go Core (/internal/auth/verify)
    participant R as Redis (Session & AI Quota)
    participant P as PostgreSQL (ACL)
    participant M as Hosted Micro-App (e.g. AI Agent)

    U->>T: Request to app.domain.com (Cookie or Recruiter Token)
    T->>G: ForwardAuth Check (Host, Path, Headers, Cookie)
    G->>R: Validate Session / Recruiter Pass
    G->>P: Check Service Status (not Maintenance) & User ACL
    alt Access Denied or Maintenance
        G-->>T: 401 / 403 Forbidden
        T-->>U: Redirect to Login or Access Denied
    else AI Endpoint with Quota
        G->>R: Check & Increment Rate Limit / Token Quota
        alt Quota Exceeded
            G-->>T: 429 Too Many Requests
            T-->>U: Quota Exceeded Response
        else Allowed
            G-->>T: 200 OK + X-Auth-User / X-Auth-Role Headers
            T->>M: Proxy Request with Trusted Identity Headers
            M-->>U: Service Response
        end
    end
```

### ۳.۲ جریان دانلود فایل با ایزولاسیون سخت‌گیرانه تک‌فایل (File Server)

```mermaid
sequenceDiagram
    participant C as Authorized Client
    participant G as Go Core API
    participant P as PostgreSQL (file_acl & audit_logs)
    participant M as MinIO (S3)
    participant T as Traefik Gateway

    C->>G: GET /api/v1/files (Authenticated)
    G->>P: Query files_metadata JOIN file_acl WHERE user_id = C
    P-->>G: Return ONLY permitted file(s)/folder(s)
    G-->>C: List showing ONLY the single permitted file

    C->>G: POST /api/v1/files/{id}/download-url
    G->>P: Verify file_acl permission for file {id}
    G->>M: Request short-lived Presigned GET URL (e.g. 60s)
    M-->>G: Presigned URL
    G->>P: Insert DOWNLOAD_REQUESTED into audit_logs
    G-->>C: Return Presigned URL
    C->>T: Direct Streaming Download from MinIO (Zero Go RAM overhead)
```

---

## ۴. مدل داده هسته (Core Database ERD)

```mermaid
erDiagram
    USERS ||--o{ SERVICE_ACL : has
    USERS ||--o{ FILE_ACL : has
    USERS ||--o{ AI_QUOTAS : has
    USERS ||--o{ AUDIT_LOGS : triggers
    USERS ||--o{ USER_RECOVERY_CODES : secures
    USERS ||--o{ USER_SESSIONS : maintains
    PROJECTS_SERVICES ||--o{ SERVICE_ACL : restricts
    PROJECTS_SERVICES ||--o{ SERVICE_SECRETS : stores
    PROJECTS_SERVICES ||--o{ AI_QUOTAS : enforces
    PROJECTS_SERVICES ||--o{ PROJECT_MEDIA : displays
    FILES_METADATA ||--o{ FILE_ACL : restricts

    USERS {
        uuid id PK
        string email UK
        string password_hash
        string role "admin | user"
        string totp_secret_enc
        boolean totp_enabled
        boolean is_active
        timestamp created_at
    }

    RECRUITER_PASSES {
        uuid id PK
        string label
        string token_hash UK
        jsonb allowed_service_ids
        int max_uses
        int used_count
        timestamp expires_at
        boolean is_revoked
        timestamp created_at
    }

    PROJECTS_SERVICES {
        uuid id PK
        string slug UK
        string name
        string type "showcase | hosted_app"
        string access_mode "public | recruiter | specific_users | private"
        string internal_url
        string public_host_or_path
        string container_name
        boolean maintenance_mode
        jsonb tech_stack
        timestamp created_at
    }

    SERVICE_ACL {
        uuid id PK
        uuid user_id FK
        uuid service_id FK
        string permission "view | execute"
        timestamp created_at
    }

    SERVICE_SECRETS {
        uuid id PK
        uuid service_id FK
        string env_key
        string encrypted_value "AES-256-GCM"
        timestamp updated_at
    }

    AI_QUOTAS {
        uuid id PK
        uuid user_id FK
        uuid service_id FK
        int rpm_limit
        int daily_request_limit
        int daily_token_limit
        timestamp updated_at
    }

    FILES_METADATA {
        uuid id PK
        string s3_key UK
        string display_name
        string folder_path
        bigint size_bytes
        string mime_type
        uuid uploaded_by FK
        timestamp created_at
    }

    FILE_ACL {
        uuid id PK
        uuid file_id FK
        uuid user_id FK
        boolean can_download
        timestamp expires_at
    }

    PORTFOLIO_PROFILE {
        uuid id PK
        string full_name
        string headline
        text bio_markdown
        string avatar_s3_key
        string resume_pdf_s3_key
        jsonb social_links
        timestamp updated_at
    }

    PORTFOLIO_ENTRIES {
        uuid id PK
        string entry_type "experience | education | skill | achievement"
        string title
        string subtitle
        text description
        int sort_order
        jsonb metadata
        timestamp updated_at
    }

    PROJECT_MEDIA {
        uuid id PK
        uuid service_id FK
        string media_type "image | video"
        string s3_key
        string caption
        int sort_order
        timestamp created_at
    }

    ALERT_RULES {
        uuid id PK
        string metric_name "cpu | ram | disk | service_down | failed_login"
        float threshold_value
        boolean is_enabled
        int cooldown_minutes
        timestamp updated_at
    }

    SYSTEM_SETTINGS {
        string key PK
        jsonb value_json
        string category "telegram | seo | system_messages | security"
        timestamp updated_at
    }

    USER_RECOVERY_CODES {
        uuid id PK
        uuid user_id FK
        string code_hash UK
        boolean is_used
        timestamp used_at
    }

    USER_SESSIONS {
        uuid id PK
        uuid user_id FK
        string token_hash UK
        string ip_address
        string user_agent
        timestamp expires_at
        boolean is_revoked
        timestamp created_at
    }

    BACKUP_RUNS {
        uuid id PK
        string backup_type "postgres | minio | full"
        string status "success | failed"
        string s3_key
        bigint size_bytes
        timestamp created_at
    }

    AUDIT_LOGS {
        bigint id PK
        uuid actor_user_id FK
        string actor_type "admin | user | recruiter | system"
        string action
        string target_type
        string target_id
        string ip_address
        jsonb metadata
        timestamp created_at
    }
```

---

## ۵. معماری امنیت، شبکه و آماده استقرار (Security & Local-to-VPS Readiness)

### ۵.۱ جداسازی شبکه‌های Docker

1. **`edge-net`:** فقط شامل `Traefik`، `Next.js`، `Go Core`، `MinIO` (فقط مسیر Presigned)، `Grafana` (فقط برای Admin پشت ForwardAuth) و Micro-Appهای مجاز.
2. **`internal-net` (`internal: true` بدون دسترسی به اینترنت):** شامل `PostgreSQL`، `Redis`، `Docker Socket Proxy`، `Prometheus`، `cAdvisor` و `Node Exporter`. هیچ پورتی از این شبکه به بیرون اکسپوز نمی‌شود.
3. **`apps-net`:** شبکه ایزوله برای Micro-Appها تا یک سرویس جانبی کرش‌کرده یا آسیب‌پذیر نتواند مستقیم به دیتابیس هسته یا MinIO متصل شود.

### ۵.۲ اصول کلیدی امنیتی

- **Stealth Showcase:** صفحات عمومی Portfolio در Next.js به هیچ عنوان لینک یا اشاره‌ای به `/admin`، `/files` یا `/hub` ندارند.
- **2FA و رمزنگاری:** ورود ادمین نیازمند TOTP 2FA است؛ رمزهای عبور با **Argon2id** هش می‌شوند و متغیرهای `service_secrets` پیش از ذخیره در PostgreSQL با **AES-256-GCM** رمزنگاری می‌گردند.
- **محدودسازی Docker Socket:** کانتینر `Go Core` به `docker.sock` دسترسی مستقیم ندارد و فقط از طریق `Docker Socket Proxy` با مجوزهای مشخص (`CONTAINERS=1`, `INFO=1`, `IMAGES=1`, `ALLOW_START=1`, `ALLOW_STOP=1`, `ALLOW_RESTARTS=1`) کار می‌کند.
- **آمادگی لوکال تا VPS:** تمام سرویس‌ها روی لوکال با یک `docker-compose.yml` و دامنه‌های `*.localhost` اجرا می‌شوند؛ در پایان `v1.0` با تغییر متغیرهای `.env` (تنظیم دامنه و ایمیل Let's Encrypt) بدون تغییر کد روی VPS مستقر می‌گردند.
- **بکاپ خودکار و بازیابی:** اجرای روزانه Backup Worker (`pg_dump` + اسنپ‌شات MinIO)، ثبت نتیجه در `backup_runs` و امکان دانلود امن از پنل ادمین (همراه با هشدار تلگرام در صورت خطای بکاپ).
- **سیاست نگهداری داده (Retention):** تنظیم `--storage.tsdb.retention.time=30d` روی Prometheus و پاک‌سازی/آرشیو خودکار `audit_logs` قدیمی‌تر از ۶ تا ۱۲ ماه.

---

## ۶. هم‌افزایی با ایجنت آینده تست بار LLM (`k6 + Grafana`)

با توجه به ایده ساخت ایجنت LLM برای تست بار وب‌سایت‌ها با `k6` و تحلیل نتایج در `Grafana`:

- **Prometheus و Grafana در لایه Shared Observability هسته** قرار می‌گیرند تا هم پایش ۲۴/۷ سرور را انجام دهند و هم بدون تکرار سرویس و مصرف رم اضافی، خروجی تست‌های `k6` را نمایش دهند.
- **k6** به‌صورت دیمون دائمی در هسته نصب نمی‌شود، بلکه در داخل **Micro-App ایجنت تست بار** (به‌صورت On-Demand هنگام اجرای تست) و همچنین در **CI/CD** استفاده می‌شود.
- برای امنیت VPS، اجرای `k6` از داخل ایجنت پشت **Access Policy (فقط ادمین یا کاربران مجاز)**، سقف هم‌زمانی (Concurrency Cap) و **Target URL Whitelisting** قرار می‌گیرد تا از سوءاستفاده برای حمله به سایت‌های دیگر جلوگیری شود.

---

## ۷. ثبت تصمیمات معماری (Architecture Decision Records)

### `ADR-001`: جایگزینی ایمیج رسمی MinIO با `pgsty/silo`

- **زمینه (Context):** شرکت MinIO نسخه متن‌باز خود را آرشیو کرد و ایمیج‌های رسمی آن از Docker Hub (`minio/minio`) حذف و در Quay.io (`401 Unauthorized`) محدود شدند.
- **تصمیم (Decision):** استفاده از ایمیج `pgsty/silo:latest` به‌عنوان فورک متن‌باز، فعال و **Drop-in Replacement** کامل MinIO (سازگاری ۱۰۰٪ با API استاندارد S3، متغیرهای `MINIO_*`، کنسول وب و متریک‌های Prometheus).
- **پیامد (Consequences):** از آنجا که بکند Go صرفاً از طریق پروتکل استاندارد S3 به لایه ذخیره‌سازی متصل می‌شود، هیچ وابستگی به فروشنده (Vendor Lock-in) ایجاد نمی‌شود و مهاجرت آتی به **RustFS**، **AWS S3**، **Cloudflare R2** یا **Arvan Object Storage** بدون تغییر کد و صرفاً با تغییر تنظیمات `.env` ممکن است.

### `ADR-002`: اجرای کامل Micro-Appها روی مسیر `/apps/<slug>` پشت `pth-forwardauth`

- **زمینه (Context):** برای اینکه مصاحبه‌کنندگان (با Recruiter Pass) یا مشتریان بتوانند ۱۰۰٪ به‌صورت کامل و تعاملی (چت زنده LLM، استریمینگ، WebSocket و فرم‌ها) بدون محدودیت‌های `iframe` با پروژه‌های میزبانی‌شده کار کنند، نیاز به یک الگوی یکپارچه اتصال کانتینرها بود.
- **تصمیم (Decision):** تعریف میدل‌ویر آماده `pth-forwardauth@file` در [dynamic.yml](../infra/traefik/dynamic.yml) متصل به `/internal/auth/verify` در Go Core و ارائه قالب استاندارد [micro-app-compose.yml](../templates/micro-app-compose.yml) برای اجرای هر پروژه مستقل روی مسیر `/apps/<slug>` (یا ساب‌دامین اختصاصی) روی شبکه `pth-edge-net`.
- **پیامد (Consequences):** هر پروژه با هر زبان یا فریم‌ورکی (Python/FastAPI، Streamlit، Next.js، Go و...) بدون تغییر در کد هسته، به‌صورت کامل و مستقیم پشت احراز هویت، ACL، Kill Switch و AI Quota منتشر می‌شود.
