# فاز ۵: طراحی تجربه و رابط کاربری (UX/UI Design) — Personal Tech Hub

- **مرحله:** فاز ۵ (طراحی سیستم بصری، معماری اطلاعات، جریان‌های کاربری و وایرفریم‌ها)
- **وضعیت:** نهایی‌شده (v1.3 — بازطراحی کامل UI/UX با الهام از Apple Design & Craft-Driven Dark Glass)
- **تاریخ:** 2026-12-08
- **زبان رابط کاربری:** انگلیسی (`English`) | **تم پیش‌فرض:** `Dark-First`

---

## ۱. هویت بصری و Design System

### ۱.۱ جهت‌گیری بصری (Visual Direction)
طراحی بر پایه زیبایی‌شناسی مهندسی و مینیمال (**Apple Translucent Materials + Linear/Vercel Precision**) با لایه‌های شیشه‌ای مات (`backdrop-filter: blur(20px) saturate(180%)`)، حاشیه نوری ظریف بالای کارت‌ها (`inset 0 1px 0 rgba(255,255,255,0.06)`)، انیمیشن‌های فیزیکی فنری (`motion/react` با `bounce: 0`)، بازخورد لمسی دکمه‌ها (`scale(0.97)`) و پشتیبانی کامل از `prefers-reduced-motion` و `prefers-reduced-transparency` انجام می‌شود.

### ۱.۲ پالت رنگی (`Dark-First Color Tokens`)

| توکن (`CSS Variable`) | مقدار Hex | کاربرد |
| --- | --- | --- |
| `--bg-canvas` | `#09090B` | پس‌زمینه اصلی صفحات |
| `--bg-surface` | `#111114` | کارت‌ها، سایدبار و پنل‌های محتوا |
| `--bg-elevated` | `#18181B` | مودال‌ها، دراپ‌داون‌ها و ردیف‌های Hover |
| `--border` | `#27272A` | خطوط جداکننده و کادرهای ظریف 1px |
| `--text-primary` | `#FAFAFA` | تیترها و متن‌های اصلی |
| `--text-muted` | `#A1A1AA` | توضیحات، برچسب‌ها و متادیتا |
| `--accent` | `#3B82F6` | دکمه‌های اصلی، لینک‌های فعال و Focus Ring |
| `--status-healthy` | `#22C55E` | سرویس سالم (`Running / Healthy`) |
| `--status-warning` | `#F59E0B` | هشدار منابع یا حالت `Maintenance` |
| `--status-critical` | `#EF4444` | خطا، `Down` بودن سرویس، حذف یا Kill Switch |
| `--status-info` | `#38BDF8` | وضعیت‌های اطلاعاتی و تگ‌های فنی |

### ۱.۳ تایپوگرافی و کامپوننت‌ها
- **فونت رابط کاربری (`UI / Headings`):** `Inter` یا `Geist Sans`
- **فونت فنی (`Monospace`):** `JetBrains Mono` یا `Geist Mono` (برای لاگ‌های زنده، آیدی کانتینرها، متریک‌های CPU/RAM، سهمیه توکن و آدرس‌های داخلی)
- **کتابخانه کامپوننت‌ها و پکیج‌ها:** `Tailwind CSS` + `motion` (`motion/react`) + `lucide-react` + `qrcode.react` + کامپوننت‌های اختصاصی `AdminShell`، `PortalShell`، `CommandPalette` (`Ctrl/Cmd + K`)، `Sparkline` (نمودار زنده SVG با `tabular-nums`)، `Dropzone` (آپلود Drag & Drop)، `ConfirmDialog` (تایید عملیات حساس) و `ToastProvider`.
- **الگوهای کلیدی تعامل:**
  - سایدبار دائمی و یکپارچه (`AdminShell`) در تمام صفحات `/admin/*` همراه با Drawer موبایل و نشانگر فعال با انیمیشن `layoutId`.
  - هدر دائمی و یکپارچه (`PortalShell`) در صفحات `/portal/*`.
  - نمایش واقعی QR Code قابل اسکن در صفحه راه‌اندازی `2FA` (`/login/2fa?mode=setup`) به همراه کلید دستی و دانلود فایل متنی Recovery Codes.
  - پیش‌نمایش Lightbox برای تصاویر پروژه‌ها در پورتفولیوی عمومی (`/`) با حفظ کامل قانون Stealth Showcase.

---

## ۲. معماری اطلاعات و نقشه مسیرها (Information Architecture & Route Map)

| مسیر (`Route`) | عنوان صفحه (انگلیسی) | نقش مجاز | نسخه | نکته امنیتی / Stealth |
| --- | --- | --- | --- | --- |
| `/` | Portfolio Home | `Public` | `v3.0` | بدون هیچ لینک به `/login`، `/admin` یا `/portal` |
| `/projects` | Selected Works | `Public` | `v3.0` | فقط معرفی + تصویر/ویدئو (Stealth Showcase) |
| `/projects/[slug]` | Project Case Study | `Public` | `v3.1` | صفحه اختصاصی هر پروژه با Markdown، گالری رسانه، لینک گیتهاب و ایمپورت خودکار README (بدون اشاره به اجرای آنلاین یا `/apps/*`) |
| `/resume` | Resume & Experience | `Public` | `v3.0` | رزومه تعاملی + لینک دانلود PDF |
| `/login` | Sign In | `Unlisted` | `v1.0` | صفحه مخفی (بدون لینک در منوی عمومی) |
| `/login/2fa` | Two-Factor Verification | `Admin` | `v1.0` | ورود کد ۶ رقمی TOTP |
| `/pass/[token]` | Recruiter Pass Gateway | `Recruiter` | `v2.0` | اعتبارسنجی خودکار توکن رزومه و انتقال به `/portal` |
| `/portal` | User Workspace | `User` / `Recruiter` | `v1.0` | صفحه خوش‌آمد و خلاصه دسترسی‌های مجاز |
| `/portal/files` | Shared Files | `User` / `Recruiter` | `v1.0` | نمایش **فقط** فایل‌ها/پوشه‌های مجاز (فقط دانلود) |
| `/portal/account` | Account & Security | `User` | `v1.0` | تغییر رمز عبور و دکمه `Revoke All Sessions` برای خروج از تمام دستگاه‌ها |
| `/portal/apps` | Hosted Apps & AI Demos | `User` / `Recruiter` | `v2.0` | نمایش فقط سرویس‌های مجاز همراه با وضعیت Quota |
| `/admin` | Command Center | `Admin` | `v1.0` | نمای کلی سرور، سرویس‌ها، هشدارها و رویدادهای اخیر |
| `/admin/services` | Services & Projects | `Admin` | `v1.0` | لیست پروژه‌ها، Kill Switch و ثبت سرویس جدید |
| `/admin/services/[id]` | Service Ops & Logs | `Admin` | `v1.0` / `v2.0` | `Start/Stop/Restart`، Live Logs، ACL، Quota و Secrets/Redeploy |
| `/admin/files` | File Server Manager | `Admin` | `v1.0` | آپلود MinIO، پوشه‌بندی و تنظیم دقیق File ACL |
| `/admin/users` | Users & Recruiter Passes | `Admin` | `v1.0` / `v2.0` | ساخت اکانت، تخصیص دسترسی، مدیریت Recruiter Pass |
| `/admin/monitoring` | Monitoring & Alerts | `Admin` | `v1.0` | متریک‌ها، لینک Grafana و تنظیمات ربات تلگرام |
| `/admin/audit` | Audit Logs | `Admin` | `v1.0` | جدول تغییرناپذیر و قابل فیلتر رویدادها |
| `/admin/content` | Content & Portfolio CMS | `Admin` | `v3.0` | مدیریت پروفایل، سوابق، مهارت‌ها، رزومه PDF و تصاویر/ویدئوهای پروژه‌ها بدون تغییر کد |
| `/admin/settings` | Platform Settings | `Admin` | `v1.0` | تنظیمات 2FA و کدهای بازیابی، بکاپ و دانلود آن، Retention Policy، آستانه‌های هشدار، بازه گزارش تلگرام، SEO و متن صفحات سیستمی |

---

## ۳. جریان‌های کلیدی کاربری (User Flows)

### ۳.۱ ورود ادمین با TOTP 2FA اجباری

```mermaid
flowchart LR
    A["Open /login"] --> B["Enter Email & Password"]
    B --> C{"Valid Credentials?"}
    C -->|No| D["Show Generic Error + Log Failed Attempt"]
    C -->|Yes| E{"Role == Admin?"}
    E -->|No| F["Create Session -> Redirect /portal"]
    E -->|Yes| G["Redirect /login/2fa"]
    G --> H["Enter 6-Digit TOTP Code"]
    H --> I{"Valid TOTP?"}
    I -->|No| D
    I -->|Yes| J["Create Admin Session + Audit Log -> Redirect /admin"]
```

### ۳.۲ دسترسی ایزوله مشتری به یک فایل مشخص

```mermaid
flowchart LR
    A["Client Logs In at /login"] --> B["Redirect to /portal/files"]
    B --> C["API Queries file_acl for This User"]
    C --> D["Render ONLY Permitted File Card"]
    D --> E["Client Clicks Download"]
    E --> F["API Issues 60s Presigned MinIO URL + Logs Audit"]
    F --> G["Browser Streams File Directly"]
```

### ۳.۳ ورود مصاحبه‌کننده با Recruiter Pass (`v2.0`)

```mermaid
flowchart LR
    A["Recruiter Clicks Link in Resume PDF"] --> B["Open /pass/token"]
    B --> C{"Token Valid, Not Expired & Not Revoked?"}
    C -->|No| D["Show Friendly Expired Pass Page"]
    C -->|Yes| E["Issue Scoped Recruiter Session + Audit Log"]
    E --> F["Redirect /portal (Allowed AI Demos & Sample Files)"]
```

---

## ۴. وایرفریم ساختاری صفحات کلیدی (Structural Wireframes)

### ۴.۱ داشبورد ادمین (`/admin`)

```text
+-----------------------------------------------------------------------+
| [Personal Tech Hub]   Search (Ctrl+K)        [Telegram: OK] [Admin v] |
+---------------+-------------------------------------------------------+
| Overview      |  SERVER HEALTH (VPS)                                  |
| Services      |  [CPU: 24%]  [RAM: 3.1/8GB]  [Disk: 38%]  [Up: 14d]   |
| File Server   |                                                       |
| Users & Pass  |  SERVICES STATUS                       [+ New Service]|
| Monitoring    |  +--------------------------------------------------+ |
| Audit Logs    |  | ai-agent-1   | Running | 120ms | [Restart][Logs] | |
| Content CMS   |  | remote-desk  | Running |  45ms | [Restart][Logs] | |
| Settings      |  | load-tester  | Stopped |   --  | [Start]  [Logs] | |
|               |  +--------------------------------------------------+ |
|               |                                                       |
|               |  RECENT AUDIT LOGS & ALERTS                           |
|               |  - 17:12 Client_A downloaded "web-v1.zip"             |
|               |  - 17:00 Telegram 30m health report sent              |
+---------------+-------------------------------------------------------+
```

### ۴.۲ جزئیات سرویس، کنترل Docker و لاگ زنده (`/admin/services/[id]`)

```text
+-----------------------------------------------------------------------+
| <- Back to Services   [ai-agent-1]  (Running)   [Kill Switch: OFF]    |
|                       [Start]  [Restart]  [Stop]  [Pull & Redeploy*]  |
+-----------------------------------------------------------------------+
| Tabs: [ Overview ] [ Live Logs ] [ Access & ACL ] [ AI Quota ] [ Env*]|
+-----------------------------------------------------------------------+
| > LIVE LOGS STREAM (JetBrains Mono)             [Filter...] [Pause]   |
| 17:20:01 INFO  Traefik ForwardAuth verified user=recruiter_01         |
| 17:20:02 INFO  Quota check passed (14/50 daily requests)              |
| 17:20:04 INFO  LLM response completed in 1.82s                        |
+-----------------------------------------------------------------------+
(* Tabs/Actions marked with * are delivered in v2.0)
```

### ۴.۳ مقایسه نمای فایل سرور: ادمین در برابر مشتری

```text
Admin View (/admin/files):
+-----------------------------------------------------------------------+
| File Server (MinIO)                         [+ New Folder] [Upload]   |
| Path: /clients/acme-web/                                              |
| - acme-final-build.zip   | 42 MB | Access: Client_Acme   | [ACL][Del] |
| - internal-notes.pdf     |  2 MB | Access: Admin Only    | [ACL][Del] |
+-----------------------------------------------------------------------+

Client View (/portal/files) — Strict Isolation:
+-----------------------------------------------------------------------+
| Shared Files                                              [Sign Out]  |
| You have access to 1 file:                                            |
| +-------------------------------------------------------------------+ |
| | [ZIP] acme-final-build.zip   | 42 MB | Shared on Dec 7 | [Download]| |
| +-------------------------------------------------------------------+ |
+-----------------------------------------------------------------------+
```

### ۴.۴ نمای عمومی Portfolio (`/` در `v3.0` — Stealth Showcase)

```text
+-----------------------------------------------------------------------+
| Ali Nekoeerad              Projects    Experience    Resume           |
+-----------------------------------------------------------------------+
| Hero: Senior Software & AI Systems Engineer                           |
| Concise bio + [View Projects]  [Download Resume PDF]                  |
+-----------------------------------------------------------------------+
| Selected Projects (No login link, no live-demo hint)                  |
| +-------------------------------+ +---------------------------------+ |
| | [Demo Video / Screenshot]     | | [Demo Video / Screenshot]       | |
| | Agentic AI Workflow Engine    | | Distributed Load Analyzer       | |
| | Go · Python · Docker          | | k6 · Prometheus · Grafana       | |
| +-------------------------------+ +---------------------------------+ |
+-----------------------------------------------------------------------+
```

### ۴.۵ مدیریت محتوای Portfolio و تنظیمات پویا (`/admin/content`)

```text
+-----------------------------------------------------------------------+
| Content & Portfolio CMS                              [Save Changes]   |
+-----------------------------------------------------------------------+
| Tabs: [ Profile & Hero ] [ Experience & Skills ] [ Project Media ] [ Resume PDF ]
+-----------------------------------------------------------------------+
| Full Name: [ Ali Nekoeerad           ]                                |
| Headline:  [ Senior Software & AI Systems Engineer                   ] |
| Bio (Markdown):                                                       |
| [ Building resilient infrastructure and agentic AI systems...        ] |
| Avatar: [avatar.webp] [Replace]   Resume PDF: [resume-v3.pdf] [Upload]|
+-----------------------------------------------------------------------+
```

---

## ۵. حالت‌های رابط کاربری و واکنش‌گرایی (UX States & Mobile Readiness)

- **حالت‌های بارگذاری و خالی (`Loading & Empty States`):** استفاده از Skeletonهای هم‌ابعاد با کارت‌ها هنگام دریافت متریک‌ها؛ نمایش پیام راهنمای تمیز در حالت خالی (مثلاً در نمای مشتری هنگام نبود فایل مجاز).
- **صفحات خطای شفاف:**
  - `403 Forbidden`: پیام محترمانه عدم دسترسی به پروژه/فایل بدون افشای وجود سایر منابع.
  - `429 Quota Exceeded`: نمایش سقف مصرف‌شده و زمان ریست سهمیه در پروژه‌های AI.
  - `503 Maintenance Mode`: نمایش صفحه «Service Temporarily Paused» هنگام فعال بودن Kill Switch.
- **واکنش‌گرایی موبایل برای ادمین (`Mobile-First Ops`):** از آنجا که هشدارهای فوری و گزارش‌های ۳۰ دقیقه‌ای در تلگرام ارسال می‌شوند، صفحات `/admin`، `/admin/services/[id]` و `/admin/monitoring` باید روی موبایل به‌راحتی قابل استفاده باشند تا ادمین بتواند بلافاصله از گوشی لاگ را ببیند یا کانتینر را Restart کند.
