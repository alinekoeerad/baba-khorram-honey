# چک‌لیست نهایی دیپلوی روی سرور Production

این راهنما مراحل استاندارد راه‌اندازی، امن‌سازی، بکاپ‌گیری و نگهداری پروژه را به‌صورت گام‌به‌گام شرح می‌دهد.

---

## ۱. آماده‌سازی فایل محیطی (`.env.production`)
1. فایل نمونه را کپی کنید:
   ```bash
   cp .env.production.example .env.production
   ```
2. با اسکریپت داخلی دو کلید رمزنگاری یکتا (حداقل ۳۲ کاراکتر) بسازید و در `ORDER_LINK_SECRET` و `BETTER_AUTH_SECRET` قرار دهید:
   ```bash
   node scripts/generate-secret.mjs
   ```
3. مقدار `POSTGRES_PASSWORD` را به یک رمز عبور قوی تغییر دهید.
4. مقدار `SITE_URL`، `NEXT_PUBLIC_SITE_URL` و `BETTER_AUTH_URL` را روی دامنه نهایی با `https://` تنظیم کنید (مثلاً `https://babakhorram.com`).
5. مقدار `TRUSTED_PROXY_PROVIDER` را متناسب با معماری لبه شبکه تنظیم کنید:
   - `nginx` (پیش‌فرض؛ وقتی ترافیک مستقیماً وارد Nginx سرور می‌شود)
   - `arvan` (وقتی سایت پشت CDN ابرآروان است)
   - `cloudflare` (وقتی سایت پشت Cloudflare است)

---

## ۲. راه‌اندازی کانتینرها و دیتابیس
1. ایمیج‌ها را بیلد و کانتینرها را بالا بیاورید:
   ```bash
   docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build
   ```
   *(هنگام بوت، `docker-entrypoint.sh` به‌طور خودکار `prisma migrate deploy` را اجرا می‌کند.)*
2. اگر اولین بار است و می‌خواهید داده‌های اولیه (محصولات، رسپی‌ها، FAQ و مجله) وارد دیتابیس شوند، یک‌بار اجرا کنید:
   ```bash
   docker compose --env-file .env.production -f docker-compose.prod.yml exec web node scripts/seed-db.mjs
   ```
3. **ساخت اولین کاربر مدیر (الزامی در Production):**
   ```bash
   docker compose --env-file .env.production -f docker-compose.prod.yml exec web \
     node scripts/admin-create.mjs --name "مدیر سایت" --email "admin@babakhorram.com" --password "StrongPasswordHere!"
   ```
4. سلامت سرویس را چک کنید:
   ```bash
   curl -fsS http://127.0.0.1:3000/api/health
   # خروجی مورد انتظار: {"status":"ok"}
   ```

---

## ۳. تنظیم Reverse Proxy و گواهی SSL
- **گزینه Nginx:** فایل `deploy/nginx.conf` را به `/etc/nginx/sites-available/babakhorram.com` کپی کرده، لینک سمبلیک به `sites-enabled` بدهید و با `certbot --nginx` گواهی SSL بگیرید.
  - این کانفیگ `client_max_body_size 15M`، سرو مستقیم `/uploads/` با کش ۱ ساله و پاکسازی هدرهای جعلی `CF-Connecting-IP` / `AR-Real-IP` را انجام می‌دهد.
- **گزینه Caddy:** فایل `deploy/Caddyfile` را به `/etc/caddy/Caddyfile` منتقل و سرویس Caddy را ری‌لود کنید (SSL خودکار).

---

## ۴. راه‌اندازی بکاپ خودکار (محلی + خارج از سرور) و Cron
1. مجوز اجرا بدهید:
   ```bash
   chmod +x deploy/backup.sh deploy/restore.sh
   ```
2. برای ارسال بکاپ به فضای ابری سازگار با S3 (مانند آروان، پارس‌پک یا لیارا) می‌توانید متغیرهای `S3_BUCKET` و `S3_ENDPOINT_URL` (یا `RCLONE_REMOTE`) را تنظیم کنید.
3. در `crontab -e` زمان‌بندی زیر را اضافه کنید:
   ```cron
   # بکاپ روزانه ساعت ۳:۰۰ بامداد (PostgreSQL + Uploads)
   0 3 * * * /bin/bash /opt/honey/deploy/backup.sh >> /var/log/honey-backup.log 2>&1

   # پاکسازی روزانه نشست‌ها و لینک‌های سفارش منقضی‌شده ساعت ۴:۰۰ بامداد
   0 4 * * * docker compose --env-file /opt/honey/.env.production -f /opt/honey/docker-compose.prod.yml exec -T web node scripts/db-maintenance.mjs >> /var/log/honey-maintenance.log 2>&1

   # پاکسازی هفتگی فایل‌های مدیای یتیم قدیمی‌تر از ۷ روز (یکشنبه‌ها ساعت ۴:۳۰)
   30 4 * * 0 docker compose --env-file /opt/honey/.env.production -f /opt/honey/docker-compose.prod.yml exec -T web node scripts/media-cleanup.mjs >> /var/log/honey-media-cleanup.log 2>&1
   ```

---

## ۵. تست بازیابی (Restore)
برای اطمینان از سالم بودن بکاپ‌ها، حداقل یک‌بار روی محیط تست بازیابی را آزمایش کنید:
```bash
./deploy/restore.sh --db /var/backups/honey/db_YYYYMMDD_HHMMSS.sql.gz --uploads /var/backups/honey/uploads_YYYYMMDD_HHMMSS.tar.gz
```
