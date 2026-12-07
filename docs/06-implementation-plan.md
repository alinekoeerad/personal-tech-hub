# فاز ۶: برنامه پیاده‌سازی، تست و استقرار (Implementation, Testing & Deployment) — Personal Tech Hub

- **مرحله:** فاز ۶ (نقشه اجرایی کدنویسی، تست، CI/CD و استقرار روی VPS)
- **وضعیت:** نهایی‌شده (v1.1)
- **تاریخ:** 2026-12-07

---

## ۱. ساختار Monorepo (Repository Structure)

تمام کدها، مسیرها، کامیت‌ها و رابط کاربری به زبان **انگلیسی** و با ساختار ماژولار زیر پیاده‌سازی می‌شوند:

```text
personal-tech-hub/
├── backend/                     # Go 1.23+ Core API & Workers
│   ├── cmd/server/              # Entrypoint (HTTP API + Telegram Bot + Schedulers)
│   ├── internal/
│   │   ├── auth/                # Login, Argon2id, TOTP 2FA, Recovery Codes, Sessions
│   │   ├── users/               # Admin-only User CRUD, Password Change
│   │   ├── files/               # MinIO Presigned URLs & Strict File/Folder ACL
│   │   ├── services/            # Project/Service Registry, ACL & Kill Switch
│   │   ├── dockerops/           # Docker Socket Proxy Client (Status, Start/Stop, Logs)
│   │   ├── monitoring/          # Prometheus Queries & Alert Rules Evaluation
│   │   ├── telegram/            # 30m Health Report & Instant Critical Alerts
│   │   ├── backup/              # Automated pg_dump + MinIO Snapshot & Download
│   │   ├── audit/               # Immutable Audit Logs & Retention Worker
│   │   └── settings/            # Dynamic System Settings
│   ├── migrations/              # PostgreSQL SQL Migrations (goose)
│   ├── Dockerfile
│   └── go.mod
├── frontend/                    # Next.js (App Router) + TypeScript + Tailwind + shadcn/ui
│   ├── src/
│   │   ├── app/
│   │   │   ├── (auth)/          # /login, /login/2fa
│   │   │   ├── (portal)/        # /portal, /portal/files, /portal/account
│   │   │   ├── (admin)/         # /admin, /admin/services, /admin/files, /admin/users, ...
│   │   │   └── (public)/        # Portfolio (v3.0 - Stealth Showcase)
│   │   ├── components/          # Reusable UI & Dark-First Design System Tokens
│   │   └── lib/                 # Typed API Client & Auth Helpers
│   ├── Dockerfile
│   └── package.json
├── infra/
│   ├── traefik/                 # Traefik v3 Static & Dynamic Configs
│   ├── prometheus/              # Scrape Configs & 30d Retention Rules
│   ├── grafana/                 # Provisioned Datasources & Dashboards
│   └── scripts/                 # Backup & Maintenance Helpers
├── tests/
│   └── k6/                      # Load & Rate-Limit Verification Scripts
├── .github/workflows/
│   └── ci.yml                   # Go Test + Next.js Build + Lint
├── docker-compose.yml           # Local Development Stack (*.localhost)
├── docker-compose.prod.yml      # VPS Production Override (Domain + Let's Encrypt TLS)
├── .env.example
└── docs/                        # Persian Product Lifecycle Docs (Phases 1–6)
```

---

## ۲. اسپرینت‌های پیاده‌سازی نسخه اول (`v1.0 — MVP Core`)

### Sprint 0: زیرساخت پایه و اجرای لوکال (`Scaffolding & Local Stack`)
- ایجاد ساختار Monorepo (`backend/`, `frontend/`, `infra/`).
- راه‌اندازی `docker-compose.yml` لوکال شامل: `Traefik v3` (روی `*.localhost`)، `PostgreSQL 16`، `Redis 7`، `MinIO`، `Docker Socket Proxy`، `Prometheus`، `cAdvisor`، `Node Exporter` و `Grafana`.
- اسکلت اولیه **Go Core** با `/healthz`، `/metrics` و اتصال به Postgres/Redis.
- اسکلت اولیه **Next.js** با تم `Dark-First` (`#09090B`) و `shadcn/ui`.

### Sprint 1: احراز هویت، 2FA، کدهای بازیابی و مدیریت کاربران
- اجرای مایگریشن‌های دیتابیس (`users`, `user_recovery_codes`, `user_sessions`, `audit_logs`, `system_settings`).
- پیاده‌سازی ورود بدون ثبت‌نام عمومی (`No Public Sign-Up`) با **Argon2id**.
- پیاده‌سازی **TOTP 2FA اجباری برای ادمین** + تولید ۸–۱۰ کد بازیابی یک‌بارمصرف (`Recovery Codes`).
- مدیریت نشست‌ها (`Revoke All Sessions`)، تغییر رمز عبور کاربر در `/portal/account` و صفحه `/admin/users`.

### Sprint 2: سرویس فایل سرور شخصی (`MinIO + Single-File ACL`)
- اتصال Go Core به MinIO و ایجاد باکت‌های پیش‌فرض.
- پیاده‌سازی `/admin/files`: آپلود فایل، ساخت پوشه، حذف و تنظیم دقیق ACL در سطح تک‌فایل یا پوشه.
- پیاده‌سازی `/portal/files`: ایزولاسیون کامل (مشتری فقط فایل‌های مجاز خود را می‌بیند و با Presigned URL ۶۰ ثانیه‌ای دانلود می‌کند) + ثبت در `audit_logs`.

### Sprint 3: پنل ادمین سطح ۱ و ۲ (`Service Registry & Docker Ops`)
- پیاده‌سازی `/admin/services` و `/admin/services/[id]`: ثبت سرویس، تعیین سطح دسترسی و Kill Switch.
- اتصال به `Docker Socket Proxy` برای نمایش وضعیت زنده (`Running/Stopped`)، مصرف CPU/RAM هر کانتینر، عملیات `Start / Stop / Restart` و استریم **Live Logs** در پنل.

### Sprint 4: مانیتورینگ، ربات تلگرام ۳۰ دقیقه‌ای، بکاپ و Retention
- اتصال `/admin/monitoring` به متریک‌های Prometheus و داشبورد Grafana + تنظیم `alert_rules`.
- راه‌اندازی **Go Telegram Bot Worker**: ارسال گزارش سلامت سرور **هر ۳۰ دقیقه یک‌بار** + ارسال هشدارهای فوری (CPU/RAM/Disk، Down شدن سرویس، Failed Logins).
- پیاده‌سازی کنسول `/admin/audit`، سیاست Retention (نگهداری ۳۰ روزه متریک‌ها و ۶–۱۲ ماهه لاگ‌ها) و Worker بکاپ روزانه (`pg_dump` + MinIO + دانلود از `/admin/settings`).

### Sprint 5: تست، سخت‌سازی امنیتی و استقرار روی VPS
- تکمیل تست‌های واحد و یکپارچه‌سازی، اسکریپت‌های `k6` و پایپ‌لاین GitHub Actions.
- خرید VPS و دامنه، سخت‌سازی سیستم‌عامل، استقرار نهایی `v1.0` و تایید تمام معیارهای تکمیل (Definition of Done).

---

## ۳. استراتژی تست و CI/CD

### ۳.۱ تست‌های خودکار
- **Backend (Go):** اجرای `go test -race ./...` برای ماژول‌های Auth/2FA، ایزولاسیون `file_acl`، اعتبارسنجی JWT/Session و منطق Alerting.
- **Frontend (Next.js):** بررسی تایپ‌ها (`tsc --noEmit`)، Lint و `next build`.
- **تست‌های امنیتی کلیدی:**
  - اطمینان از اینکه کاربر عادی با تغییر ID فایل در URL نتواند فایل دیگران را ببیند یا دانلود کند (`403 Forbidden`).
  - اطمینان از مسدود بودن ورود ادمین بدون کد 2FA یا Recovery Code.
  - اطمینان از رعایت Stealth (نبود لینک عمومی به `/admin` و `/portal`).
- **Load & Rate-Limit Testing (`k6`):** اسکریپت‌های `tests/k6/` برای تست پایداری API، Rate Limiting ورود و دانلود هم‌زمان Presigned.

### ۳.۲ GitHub Actions (`.github/workflows/ci.yml`)
با هر `Push` یا `Pull Request` روی شاخه `main`:
1. اجرای `go vet` و `go test -race ./...`
2. اجرای `npm ci`، `npm run lint` و `npm run build`
3. اعتبارسنجی فایل‌های `docker-compose.yml`

---

## ۴. چک‌لیست استقرار روی VPS (Local-to-VPS Go-Live Checklist)

بهترین زمان اجرای این چک‌لیست، بلافاصله پس از پاس شدن تست‌های **Sprint 4 و 5** روی لوکال است:

1. **تهیه زیرساخت:** VPS با مشخصات پیشنهادی (`4 vCPU / 8GB RAM / 80–120GB SSD`، Ubuntu 24.04 LTS) و ثبت رکوردهای DNS (`@` و `*` روی IP سرور).
2. **سخت‌سازی اولیه سرور (OS Hardening):** غیرفعال کردن ورود رمزدار SSH (فقط SSH Key)، فعال‌سازی فایروال UFW فقط روی پورت‌های `22`، `80` و `443`، و نصب Docker Engine + Docker Compose.
3. **پیکربندی محیط Production:** ساخت فایل `.env` روی سرور با کلیدهای تصادفی قوی (Postgres، Redis، MinIO، کلید رمزنگاری `AES-256-GCM`، توکن ربات تلگرام، Chat ID ادمین و دامنه اصلی).
4. **اجرای استک:** اجرای `docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build` و اجرای خودکار مایگریشن‌های دیتابیس.
5. **تست تایید نهایی در محیط واقعی:**
   - بررسی گواهی SSL خودکار Let's Encrypt روی دامنه
   - ورود ادمین با 2FA و ذخیره ایمن Recovery Codes
   - آپلود فایل تست و بررسی دانلود ایزوله با اکانت تست مشتری
   - دریافت اولین گزارش ۳۰ دقیقه‌ای ربات تلگرام و تست یک هشدار فوری و بکاپ دستی

---

## ۵. وضعیت تحقق نسخه‌ها (`v1.0.0` تا `v3.0.0`)

تمامی سه نقطه عطف نقشه راه محصول پیاده‌سازی و تگ‌گذاری شده‌اند:
- **`v1.0.0` (MVP Core):** هسته Go، احراز هویت بدون ثبت‌نام عمومی + TOTP 2FA و کدهای بازیابی، فایل سرور S3/Silo با ایزولاسیون تک‌فایل، پنل ادمین سطح ۱ و ۲، مانیتورینگ Prometheus/Grafana + گزارش ۳۰ دقیقه‌ای تلگرام، بکاپ خودکار و کیت استقرار VPS ([07-deployment-guide.md](./07-deployment-guide.md)).
- **`v2.0.0` (Project Hub & Level 3 Ops):** میدل‌ویر `pth-forwardauth@file`، سهمیه‌بندی AI، **Recruiter Pass** (`/pass/[token]`)، مدیریت رمزنگاری‌شده Secrets، دکمه `Pull & Redeploy` و قالب آماده [micro-app-compose.yml](../templates/micro-app-compose.yml) برای اجرای کامل پروژه‌ها روی `/apps/<slug>`.
- **`v3.0.0` (Stealth Portfolio & CMS):** صفحه عمومی انگلیسی `/` با قانون Stealth Showcase و پنل مدیریت محتوای `/admin/content` (پروفایل، سوابق، مهارت‌ها، رزومه PDF و تصاویر/ویدئوهای پروژه‌ها).
