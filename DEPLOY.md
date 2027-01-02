# Putting Kalavix live on kalavix.in

Kalavix goes on the **same Hostinger VPS as BHC** (`srv1833635.hstgr.cloud`, IP `200.97.172.67`)
and is set up **the same way BHC was**:

- Kalavix runs in its own Docker project (`kalavix`) in `/opt/kalavix`.
- NovaStay's Nginx container (`novastay-nginx-1`) already owns ports 80/443. Kalavix only
  **adds** its own blocks to the end of that Nginx file; nothing of NovaStay or BHC is changed,
  restarted or removed.
- Its data (database, uploaded images) lives in `/opt/kalavix/data`, so rebuilding the app never loses it.

Commands in **PowerShell** boxes run on your Windows PC. Everything else runs on the server.

> **Never run** `docker system prune`, `docker compose down -v`, or anything inside
> `/root/NovaStay` or `/opt/bhc2026`. Never edit the Nginx file with `nano`/`sed -i`
> (it's mounted into the container; only append with `>>` as shown below).

---

## Step 1 — DNS (Hostinger → Domains → kalavix.in → DNS / Nameservers)

| Type | Name | Points to        | TTL |
|------|------|------------------|-----|
| A    | @    | 200.97.172.67    | 300 |
| A    | www  | 200.97.172.67    | 300 |

Delete any other `A`/`AAAA` record for `@` or `www` (Hostinger adds a "parking" one, e.g. `2.57.91.91`).
Keep any `MX`/`TXT` (email) records. Check from your PC until it shows `200.97.172.67`:

```powershell
nslookup kalavix.in
```

## Step 2 — Log in and look before touching anything

```powershell
ssh root@200.97.172.67
```

```bash
docker ps --format 'table {{.Names}}\t{{.Status}}'      # NovaStay + BHC should all be "Up (healthy)"
free -h && df -h /                                       # need ~2 GB free RAM for the build
ss -ltn | grep -c ':3110 ' || true                       # must print 0 (port free)
docker inspect novastay-nginx-1 --format '{{range .Mounts}}{{.Source}} -> {{.Destination}}{{"\n"}}{{end}}'
certbot certificates | grep -E 'Certificate Name|Expiry'
```

The `inspect` line must show `/root/NovaStay/nginx/compose.conf -> /etc/nginx/conf.d/default.conf`
and `/etc/letsencrypt`. If the names differ, stop and use the names you see in the steps below.

## Step 3 — Get the code and make the folders

```bash
mkdir -p /opt/kalavix && cd /opt/kalavix
git clone https://github.com/Sahilssr1/NovaPost.git source
install -d -o 1001 -g 1001 /opt/kalavix/data/db /opt/kalavix/data/uploads /opt/kalavix/data/cache
mkdir -p /opt/kalavix/acme/.well-known/acme-challenge /opt/kalavix/backups /opt/kalavix/rollback
```

## Step 4 — Settings file

```bash
cd /opt/kalavix/source
openssl rand -base64 48        # copy this — it's your AUTH_SECRET
nano .env
```

Paste, fill in, save (`Ctrl+O`, `Enter`, `Ctrl+X`):

```env
AUTH_SECRET="PASTE-THE-RANDOM-STRING"
APP_URL="https://kalavix.in"

# Your real admin login — created once by the seed in step 5
SEED_ADMIN_EMAIL="you@yourmail.com"
SEED_ADMIN_PASSWORD="a-long-strong-password"

# Optional — fill in later (see "Turning on paid features")
RAZORPAY_KEY_ID=""
RAZORPAY_KEY_SECRET=""
RAZORPAY_WEBHOOK_SECRET=""
ANTHROPIC_API_KEY=""
AI_MODEL="claude-opus-5-5"
PIXABAY_API_KEY=""
UNSPLASH_ACCESS_KEY=""
PEXELS_API_KEY=""
```

```bash
chmod 600 .env
```

(`DATABASE_URL` is set by `compose.yml`; don't add it here.)

## Step 5 — Build, create the database, add templates

The build takes ~5–10 minutes and uses the CPU heavily, so do it at a quiet time.

```bash
cd /opt/kalavix/source
docker compose build app tools
docker compose --profile tools run --rm tools npx prisma db push --skip-generate
docker compose --profile tools run --rm tools npm run db:seed
chown -R 1001:1001 /opt/kalavix/data/db
```

> **Keep your local designs instead of starting fresh?** Skip the `db:seed` line. From your PC
> (in the `NovaPost` folder) copy the database and uploads, then fix ownership on the server:
>
> ```powershell
> scp prisma\dev.db root@200.97.172.67:/opt/kalavix/data/db/kalavix.db
> ```
> ```powershell
> scp -r public\uploads root@200.97.172.67:/opt/kalavix/data/
> ```
> ```bash
> chown -R 1001:1001 /opt/kalavix/data
> ```
> Your login is then `admin@kalavix.local` with your local password — change it after step 9.

## Step 6 — Start Kalavix

```bash
docker compose up -d app acme
docker compose ps                                  # app should become "healthy" within ~1 min
curl -s http://127.0.0.1:3110/api/health           # {"ok":true}
docker network inspect novastay-network --format '{{range .Containers}}{{.Name}} {{end}}'
```

The last line must list `kalavix-app-1` and `kalavix-acme-1`. If either is missing:

```bash
docker network connect --alias kalavix-app  novastay-network kalavix-app-1
docker network connect --alias kalavix-acme novastay-network kalavix-acme-1
```

## Step 7 — Add kalavix.in to the shared Nginx (HTTP first)

Back up the file, append the Kalavix block, test, and reload only if the test passes:

```bash
CONF=/root/NovaStay/nginx/compose.conf
cp -p $CONF /opt/kalavix/rollback/compose.conf.before-kalavix
cat /opt/kalavix/source/deploy/nginx-kalavix-http.conf >> $CONF
docker exec novastay-nginx-1 nginx -t && docker exec novastay-nginx-1 nginx -s reload
```

If `nginx -t` prints an error, put the original back (this keeps the mounted file intact):

```bash
cat /opt/kalavix/rollback/compose.conf.before-kalavix > $CONF && docker exec novastay-nginx-1 nginx -t
```

Check the certificate path works (needs step 1's DNS to be live):

```bash
echo ok > /opt/kalavix/acme/.well-known/acme-challenge/ping
curl -s http://kalavix.in/.well-known/acme-challenge/ping       # prints: ok
rm /opt/kalavix/acme/.well-known/acme-challenge/ping
```

## Step 8 — Free HTTPS certificate

Uses the certbot already on the server; NovaStay's and BHC's certificates are not touched.

```bash
certbot certonly --webroot -w /opt/kalavix/acme -d kalavix.in -d www.kalavix.in
```

Then add the HTTPS block the same careful way:

```bash
CONF=/root/NovaStay/nginx/compose.conf
cp -p $CONF /opt/kalavix/rollback/compose.conf.before-kalavix-https
cat /opt/kalavix/source/deploy/nginx-kalavix-https.conf >> $CONF
docker exec novastay-nginx-1 nginx -t && docker exec novastay-nginx-1 nginx -s reload
```

Open **https://kalavix.in** 🎉

**Auto-renewal.** Certbot renews by itself, but Nginx only picks up a renewed certificate when it
reloads. If `ls /etc/letsencrypt/renewal-hooks/deploy/` shows no script that reloads
`novastay-nginx-1`, add one (it only reloads Nginx after a successful renewal — also helps NovaStay/BHC):

```bash
cat > /etc/letsencrypt/renewal-hooks/deploy/reload-shared-nginx.sh <<'EOF'
#!/bin/sh
docker exec novastay-nginx-1 nginx -t && docker exec novastay-nginx-1 nginx -s reload
EOF
chmod +x /etc/letsencrypt/renewal-hooks/deploy/reload-shared-nginx.sh
certbot renew --dry-run --cert-name kalavix.in
```

## Step 9 — Check everything

- https://kalavix.in, Templates, open a template in the editor, download a PNG
- Sign up a test account, log in, upload an image (Dashboard → Uploads), log out
- Log in as admin and change the password in Dashboard → Settings
- NovaStay and BHC still fine: `docker ps` all healthy, and both sites open in the browser

App errors: `docker compose -f /opt/kalavix/source/compose.yml logs --tail 100 app`

---

## Updating the site later

Push changes from your PC to GitHub, then on the server:

```bash
cd /opt/kalavix/source
git pull
docker compose build app tools
docker compose --profile tools run --rm tools npx prisma db push --skip-generate
chown -R 1001:1001 /opt/kalavix/data/db
docker compose up -d app
docker exec novastay-nginx-1 nginx -s reload
```

## Admin panel on admin.kalavix.in

The admin panel works at `kalavix.in/admin` out of the box. To move it to its own address:

**1. DNS.** In Hostinger → Domains → kalavix.in → DNS, add a record: type **A**, name **admin**,
points to the **same IP** as the `@` record. Wait until this prints that IP:

```bash
getent hosts admin.kalavix.in
```

**2. Nginx, HTTP first** (same careful way as step 7):

```bash
cd /opt/kalavix/source && git pull
CONF=/root/NovaStay/nginx/compose.conf
cp -p $CONF /opt/kalavix/rollback/compose.conf.before-admin
cat /opt/kalavix/source/deploy/nginx-kalavix-admin-http.conf >> $CONF
docker exec novastay-nginx-1 nginx -t && docker exec novastay-nginx-1 nginx -s reload
```

If `nginx -t` fails: `cat /opt/kalavix/rollback/compose.conf.before-admin > $CONF`

**3. Certificate** (a separate one, so the kalavix.in certificate isn't touched), then the HTTPS block:

```bash
certbot certonly --webroot -w /opt/kalavix/acme -d admin.kalavix.in
cp -p $CONF /opt/kalavix/rollback/compose.conf.before-admin-https
cat /opt/kalavix/source/deploy/nginx-kalavix-admin-https.conf >> $CONF
docker exec novastay-nginx-1 nginx -t && docker exec novastay-nginx-1 nginx -s reload
```

**4. Settings.** Add these two lines to the end of `/opt/kalavix/source/.env`:

```bash
cat >> /opt/kalavix/source/.env <<'EOF'
ADMIN_HOST="admin.kalavix.in"
COOKIE_DOMAIN=".kalavix.in"
EOF
```

**5. Rebuild and restart** (the build takes 5–10 minutes):

```bash
cd /opt/kalavix/source
docker compose build app tools
docker compose up -d app
```

Now `https://admin.kalavix.in` opens the admin panel, and `kalavix.in/admin` forwards there.
You'll need to log in once more. To go back to `/admin`, delete the two lines from `.env` and run
`docker compose up -d app` again (the Nginx blocks can stay).

## Continue with Google

The Google button appears on Log in / Sign up once two keys are in `.env`.
Same email = same account, so people who signed up with a password can also use Google.

**1. Google Cloud** (signed in with the Google account that should own the app):
1. https://console.cloud.google.com → project picker → **New project** → name `Kalavix` → Create.
2. **APIs & Services → OAuth consent screen** (Google Auth Platform) → Get started:
   app name `Kalavix`, support email = your email, audience **External**, contact email = your email → Create.
3. **Branding**: logo (optional), home page `https://kalavix.in`, privacy policy and terms links if you have them,
   authorised domain `kalavix.in`.
4. **Clients → Create client** → type **Web application**, name `Kalavix web`:
   - Authorised JavaScript origins: `https://kalavix.in`
   - Authorised redirect URIs: `https://kalavix.in/api/auth/google/callback`
   (for local testing also add `http://localhost:3000` and `http://localhost:3000/api/auth/google/callback`)
5. Copy the **Client ID** and **Client secret** (shown once — download the JSON or keep it safe).
6. **Audience → Publish app** (move from Testing to In production). Only the basic
   name/email/photo scopes are used, so no Google review is needed.

**2. Server** — add the keys (don't screenshot this screen):

```bash
nano /opt/kalavix/source/.env
# add at the end:
# GOOGLE_CLIENT_ID="...apps.googleusercontent.com"
# GOOGLE_CLIENT_SECRET="..."
cd /opt/kalavix/source && docker compose up -d app
```

`APP_URL` in `.env` must be exactly `https://kalavix.in` — the redirect URI is built from it.
Admin → Settings → Connected services shows "Continue with Google: On" when it's working.

## Nightly backups (database + uploads, keeps 14 days)

```bash
apt install -y sqlite3
crontab -e
```

Add:

```cron
30 2 * * * sh /opt/kalavix/source/deploy/backup.sh >> /opt/kalavix/backups/backup.log 2>&1
```

Now and then download `/opt/kalavix/backups` to your PC (WinSCP) so a copy lives off the server.

## Turning on paid features

Edit `/opt/kalavix/source/.env`, then `cd /opt/kalavix/source && docker compose up -d app`.

| Feature | Keys | Where |
|---|---|---|
| Payments | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Razorpay Dashboard → API Keys. Webhook URL `https://kalavix.in/api/payments/webhook`, events `payment.captured`, `payment.failed`. |
| AI writer & AI poster | `ANTHROPIC_API_KEY` | console.anthropic.com → API Keys |
| Background remover | none | Our own: `docker compose build remover`, then `docker compose up -d remover app`. Price and on/off switch in Admin → Settings. |
| More stock photos | `PIXABAY_API_KEY`, `UNSPLASH_ACCESS_KEY` | pixabay.com/api/docs, unsplash.com/developers |

## Taking Kalavix off the server (if ever needed)

```bash
cd /opt/kalavix/source && docker compose down          # no -v; data stays in /opt/kalavix/data
cat /opt/kalavix/rollback/compose.conf.before-kalavix > /root/NovaStay/nginx/compose.conf
docker exec novastay-nginx-1 nginx -t && docker exec novastay-nginx-1 nginx -s reload
```

## What's where

| Thing | Location |
|---|---|
| Code | `/opt/kalavix/source` (git clone) |
| Settings / secrets | `/opt/kalavix/source/.env` |
| Database | `/opt/kalavix/data/db/kalavix.db` |
| Uploaded images | `/opt/kalavix/data/uploads` |
| Backups | `/opt/kalavix/backups` |
| Nginx backups | `/opt/kalavix/rollback` |
| App on the server | `127.0.0.1:3110` (inside Docker: `kalavix-app:3000`) |
