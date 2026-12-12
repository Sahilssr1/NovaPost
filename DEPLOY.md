# Putting Kalavix live on kalavix.in (VPS)

This guide assumes an **Ubuntu 22.04 or 24.04** VPS where you can log in as `root`.
Replace `YOUR_SERVER_IP` with your VPS's IP address everywhere below.

Commands in **PowerShell** boxes run on your Windows PC. Everything else runs on the
server after you have logged in with `ssh`.

---

## Step 1 — Point the domain at the server (DNS)

In your domain panel (where you bought kalavix.in), open **DNS / Manage DNS records** and set:

| Type | Name | Value            | TTL  |
|------|------|------------------|------|
| A    | @    | YOUR_SERVER_IP   | 3600 |
| A    | www  | YOUR_SERVER_IP   | 3600 |

Delete any other **A** or **AAAA** records for `@` and `www` (for example a "parking" page).
DNS can take from a few minutes to a few hours. Check it from your PC:

```powershell
nslookup kalavix.in
```

It should show your server's IP.

---

## Step 2 — Log in to the server

```powershell
ssh root@YOUR_SERVER_IP
```

## Step 3 — Update the server and install the tools

```bash
apt update && apt upgrade -y
apt install -y git nginx curl ufw sqlite3

# Node.js 22 (LTS)
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt install -y nodejs
node -v      # should print v22.x

# PM2 keeps the app running and restarts it after a reboot
npm install -g pm2

# Firewall: allow SSH and web traffic only
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw --force enable
```

## Step 4 — Put the code on the server

**Option A — from GitHub (recommended, makes updates easy).**
First commit and push the project from your PC (`.env`, the database and uploads are
already excluded by `.gitignore`). Then on the server:

```bash
mkdir -p /var/www && cd /var/www
git clone https://github.com/Sahilssr1/NovaPost.git kalavix
cd kalavix
```

(If the repository is private, GitHub will ask for your username and a
**personal access token** instead of a password.)

**Option B — upload a zip.** Zip the `NovaPost` folder **without** `node_modules` and `.next`,
upload it with WinSCP/FileZilla to `/var/www/`, then:

```bash
cd /var/www && apt install -y unzip && unzip NovaPost.zip && mv NovaPost kalavix && cd kalavix
```

## Step 5 — Create the production settings file

```bash
cd /var/www/kalavix
openssl rand -base64 48      # copy the output — this is your AUTH_SECRET
nano .env
```

Paste this, fill in your values, then save with `Ctrl+O`, `Enter`, `Ctrl+X`:

```env
DATABASE_URL="file:./prod.db"
AUTH_SECRET="PASTE-THE-RANDOM-STRING-HERE"
APP_URL="https://kalavix.in"

# Your real admin login (used once by the seed in step 6)
SEED_ADMIN_EMAIL="you@yourmail.com"
SEED_ADMIN_PASSWORD="a-long-strong-password"

# Optional — leave empty until you have them
RAZORPAY_KEY_ID=""
RAZORPAY_KEY_SECRET=""
RAZORPAY_WEBHOOK_SECRET=""
ANTHROPIC_API_KEY=""
AI_MODEL="claude-opus-5-5"
REMOVE_BG_API_KEY=""
PIXABAY_API_KEY=""
UNSPLASH_ACCESS_KEY=""
PEXELS_API_KEY=""
```

```bash
chmod 600 .env
```

## Step 6 — Install, create the database, build

```bash
cd /var/www/kalavix
npm ci                 # installs packages (takes a few minutes)
npx prisma db push     # creates prisma/prod.db with all tables
npm run db:seed        # adds templates, festivals, plans and your admin account
npm run build          # production build (a few minutes)
mkdir -p public/uploads storage
```

> **Want to keep your local designs and uploads instead of starting fresh?**
> Skip `npm run db:seed` and copy two things from your PC to the server:
> `prisma/dev.db` → `/var/www/kalavix/prisma/prod.db`, and the contents of
> `public/uploads/` → `/var/www/kalavix/public/uploads/`.
> Your login is then the same as on your PC.

## Step 7 — Start the app with PM2

```bash
cd /var/www/kalavix
pm2 start npm --name kalavix -- start
pm2 save
pm2 startup systemd -u root --hp /root    # run the command it prints, if any
curl -I http://127.0.0.1:3000              # should say "HTTP/1.1 200 OK"
```

## Step 8 — Nginx (connects kalavix.in to the app)

```bash
nano /etc/nginx/sites-available/kalavix
```

Paste:

```nginx
server {
    listen 80;
    server_name kalavix.in www.kalavix.in;

    client_max_body_size 15m;   # image uploads are up to 10 MB

    # Images users upload are written to disk after the build,
    # so Nginx serves them directly.
    location /uploads/ {
        alias /var/www/kalavix/public/uploads/;
        expires 30d;
        add_header Cache-Control "public";
        try_files $uri =404;
    }

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 120s;
    }
}
```

```bash
ln -s /etc/nginx/sites-available/kalavix /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx
```

Open **http://kalavix.in** — the site should load (without the padlock yet).

## Step 9 — Free HTTPS certificate (padlock)

Only do this after step 1's DNS check shows your server IP.

```bash
apt install -y certbot python3-certbot-nginx
certbot --nginx -d kalavix.in -d www.kalavix.in
```

Enter your email, agree, and choose **redirect HTTP to HTTPS** if asked.
Certificates renew automatically. Now open **https://kalavix.in**.

## Step 10 — Check everything works

- Home page, Templates, a template opening in the editor
- Sign up a test account, log in, log out
- Upload an image (Dashboard → Uploads) and see it appear
- Download a design as PNG

If something fails, look at the app's log:

```bash
pm2 logs kalavix --lines 100
```

---

## Updating the site later

After you change code on your PC and push it to GitHub:

```bash
cd /var/www/kalavix
git pull
npm ci
npx prisma db push
npm run build
pm2 restart kalavix
```

## Daily backups (database + uploads)

```bash
mkdir -p /root/backups
crontab -e
```

Add this line (runs every night at 2:30 and keeps 14 days):

```cron
30 2 * * * sqlite3 /var/www/kalavix/prisma/prod.db ".backup '/root/backups/kalavix-$(date +\%F).db'" && tar -czf /root/backups/uploads-$(date +\%F).tgz -C /var/www/kalavix/public uploads && find /root/backups -mtime +14 -delete
```

Download `/root/backups` to your PC now and then (WinSCP) so a copy lives off the server.

## Turning on the optional features

Edit `/var/www/kalavix/.env`, then run `pm2 restart kalavix --update-env`.

| Feature | Keys | Where to get them |
|---|---|---|
| Payments | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Razorpay Dashboard → Settings → API Keys. Add a webhook to `https://kalavix.in/api/payments/webhook` for `payment.captured` and `payment.failed`, and copy its secret. |
| AI writer & AI poster | `ANTHROPIC_API_KEY` | console.anthropic.com → API Keys |
| Background remover | `REMOVE_BG_API_KEY` | remove.bg → API |
| More stock photos | `PIXABAY_API_KEY`, `UNSPLASH_ACCESS_KEY` | pixabay.com/api/docs, unsplash.com/developers |

## Good to know

- **SQLite is fine on one server** for a launch. If traffic grows a lot, move to PostgreSQL
  (change `provider` in `prisma/schema.prisma` and `DATABASE_URL`).
- Never share or commit the `.env` file — it holds your secrets.
- Change the admin password from **Dashboard → Settings** after first login.
