# راهنمای جامع استقرار روی VPS و دامنه (Production Deployment Guide) — Personal Tech Hub

- **وضعیت:** نهایی‌شده (v1.0)
- **تاریخ:** 2026-12-07
- **کیت استقرار مرتبط:** [vps-setup.sh](../infra/scripts/vps-setup.sh) · [deploy.sh](../infra/scripts/deploy.sh) · [docker-compose.prod.yml](../docker-compose.prod.yml)

---

## ۱. پیش‌نیازهای سرور و دامنه

- **سیستم‌عامل پیشنهادی:** Ubuntu `24.04 LTS`
- **منابع سخت‌افزاری پیشنهادی:** `4 vCPU` / `8 GB RAM` / `80–120 GB SSD`
- **دامنه شخصی:** ثبت‌شده با امکان مدیریت رکوردهای DNS

---

## ۲. تنظیم رکوردهای DNS

در پنل DNS دامنه (مثلاً Cloudflare با حالت **DNS Only** یا پنل رجیسترار)، دو رکورد زیر را به IP سرور VPS متصل کنید:

| نوع رکورد | نام (`Host`) | مقدار (`Target`) | کاربرد |
| --- | --- | --- | --- |
| `A` | `@` | `YOUR_VPS_IP` | دامنه اصلی (Portfolio و پنل وب) |
| `A` | `*` | `YOUR_VPS_IP` | ساب‌دامین‌ها (`api.`, `grafana.`, `s3.`, و Micro-Appها) |

---

## ۳. آماده‌سازی اولیه سرور (OS Hardening & Docker)

به سرور با SSH متصل شوید، مخزن را کلون کنید و اسکریپت آماده‌سازی را اجرا نمایید:

```bash
git clone https://github.com/alinekoeerad/personal-tech-hub.git
cd personal-tech-hub
sudo bash infra/scripts/vps-setup.sh
```

این اسکریپت به‌صورت خودکار کارهای زیر را انجام می‌دهد:
1. نصب به‌روزرسانی‌های امنیتی و `fail2ban`
2. فعال‌سازی فایروال **UFW** و بستن تمام پورت‌ها به‌جز `22` (SSH)، `80` (HTTP) و `443` (HTTPS)
3. نصب **Docker Engine** و **Docker Compose Plugin**
4. ساخت فایل `.env` با رمزهای تصادفی و کلیدهای رمزنگاری قوی (`openssl rand`)

---

## ۴. تکمیل متغیرهای ضروری در `.env`

فایل `.env` را باز کنید (`nano .env`) و موارد زیر را با مقادیر واقعی خودتان جایگزین نمایید:

| متغیر | مقدار نمونه | توضیح |
| --- | --- | --- |
| `DOMAIN` | `yourdomain.com` | دامنه اصلی بدون `https://` |
| `ACME_EMAIL` | `you@yourdomain.com` | ایمیل برای صدور و تمدید خودکار SSL از Let's Encrypt |
| `INITIAL_ADMIN_EMAIL` | `admin@yourdomain.com` | ایمیل ورود مدیر سیستم |
| `INITIAL_ADMIN_PASSWORD` | `یک رمز عبور بسیار قوی` | رمز عبور اولیه ادمین |
| `TELEGRAM_BOT_TOKEN` | `123456:ABC...` | توکن ربات تلگرام از `@BotFather` |
| `TELEGRAM_ADMIN_CHAT_ID` | `987654321` | آیدی عددی چت تلگرام شما |

---

## ۵. استقرار و صدور خودکار SSL

اسکریپت استقرار را اجرا کنید:

```bash
bash infra/scripts/deploy.sh
```

این اسکریپت استک را با `docker-compose.prod.yml` بالا می‌آورد، داشبورد ناامن Traefik را می‌بندد و گواهی‌های TLS (HTTPS) را خودکار صادر می‌کند.

---

## ۶. چک‌لیست تایید پس از استقرار (Go-Live Checklist)

1. باز کردن `https://yourdomain.com/login` و ورود با اطلاعات ادمین
2. فعال‌سازی **TOTP 2FA** و ذخیره امن **۱۰ کد بازیابی**
3. رفتن به `https://yourdomain.com/admin/monitoring` و زدن دکمه **Send Test Telegram Report**
4. رفتن به `https://yourdomain.com/admin/settings` و زدن **Run Backup Now** برای تست بکاپ S3/Silo
5. بررسی باز شدن `https://yourdomain.com/` بدون هیچ لینک عمومی به `/admin` یا `/login` (Stealth Showcase)

---

## ۷. نگهداری و به‌روزرسانی نسخه‌های بعدی

برای دریافت تغییرات جدید از GitHub و ری‌بیلد بدون قطعی دیتابیس:

```bash
cd personal-tech-hub
bash infra/scripts/deploy.sh
```
