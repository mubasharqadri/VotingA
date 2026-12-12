# CivitasRoll Pakistan — Installation & Deployment Guide
### Complete Setup Instructions for Web / Cloud, Windows & Linux

| Metadata | Details |
| :--- | :--- |
| **Platform** | CivitasRoll Pakistan — Electoral Constituency, CNIC & NADRA Voter Registry |
| **Version** | `2026 Revision · Phase 4.4` |
| **Reporting Stack** | `exceljs` `4.4.0` (OpenXML `.xlsx`) · `jspdf` `4.2.1` + `jspdf-autotable` `5.0.9` (A4 Vector `.pdf`) |
| **API Hygiene** | Zero deprecated functions, types, or call overloads (verified via TypeScript AST scan) |
| **Runtime** | Node.js `20.x` or `22.x LTS` (Recommended: `22.19+`) |
| **Framework** | Next.js `16.4.6` (App Router · Turbopack) + React `19.2.6` |
| **Database** | PostgreSQL `15.x` / `16.x` / `17.x` (via Drizzle ORM `0.45.2`) |
| **Default Port** | `3000` (HTTP) — terminate HTTPS (`443`) via Nginx/Cloudflare/Vercel |
| **Health Endpoint** | `GET /api/health` → returns `{ "ok": true }` (HTTP `200`) |

---

## Table of Contents

1. [System Requirements & Prerequisites](#1-system-requirements--prerequisites)
2. [Environment Variables Configuration (`.env`)](#2-environment-variables-configuration-env)
3. [Linux Installation (Ubuntu / Debian & RHEL / Rocky)](#3-linux-installation-ubuntu--debian--rhel--rocky)
4. [Windows Installation (Windows 10 / 11 & Windows Server)](#4-windows-installation-windows-10--11--windows-server)
5. [Web / Cloud Production Deployment](#5-web--cloud-production-deployment)
   - [Option A: Self-Hosted Linux VPS (Nginx + Let's Encrypt SSL + PM2)](#option-a-self-hosted-linux-vps-nginx--lets-encrypt-ssl--pm2)
   - [Option B: Vercel + Managed PostgreSQL (Neon / Supabase / AWS RDS)](#option-b-vercel--managed-postgresql-neon--supabase--aws-rds)
   - [Option C: Docker & Docker Compose](#option-c-docker--docker-compose)
6. [Database Schema Push & Initial Seeding](#6-database-schema-push--initial-seeding)
7. [Post-Installation Verification Checklist](#7-post-installation-verification-checklist)
8. [Backup, Restore & Routine Upgrades](#8-backup-restore--routine-upgrades)
9. [Troubleshooting Matrix](#9-troubleshooting-matrix)

---

## 1. System Requirements & Prerequisites

### Minimum Hardware Sizing

| Environment | CPU | RAM | Storage | Concurrent Officers |
| :--- | :--- | :--- | :--- | :--- |
| **Local Development** | 2 vCPU | 4 GB | 5 GB SSD | 1–5 |
| **District Office (Small)** | 2–4 vCPU | 8 GB | 40 GB NVMe SSD | 10–50 |
| **Provincial / National Production** | 8+ vCPU | 16–32 GB | 200+ GB NVMe SSD (RAID/Managed) | 100–500+ |

### Required Software

- **Node.js**: `v20.18+` or `v22.x LTS` (`npm` `v10+` included)
- **PostgreSQL**: `v15+` or `v16+` with `psql` CLI tools
- **Git**: For pulling source repositories (optional if extracting an archive)
- **Web Browser (Client)**: Modern Chrome, Edge, Firefox, or Safari (**HTTPS required** in production for live webcam Face Recognition via `navigator.mediaDevices.getUserMedia()`)

---

## 2. Environment Variables Configuration (`.env`)

Create a `.env` file in the project root directory (never commit production secrets to Git).

```env
# ─────────────────────────────────────────────────────────────
# REQUIRED: PostgreSQL Connection String
# ─────────────────────────────────────────────────────────────
DATABASE_URL="postgresql://civitas_user:STRONG_DB_PASSWORD@127.0.0.1:5432/app_db"

# ─────────────────────────────────────────────────────────────
# REQUIRED IN PRODUCTION: JWT Signing Secret (min 32+ random bytes)
# Generate with: node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
# ─────────────────────────────────────────────────────────────
AUTH_SECRET="replace-with-a-96-character-hex-random-secret-key"

# ─────────────────────────────────────────────────────────────
# SECURITY: Enable Secure Cookie Flag over HTTPS in Production
# Set to "true" once deployed behind HTTPS / SSL
# ─────────────────────────────────────────────────────────────
FORCE_HTTPS="true"
NODE_ENV="production"
PORT="3000"

# ─────────────────────────────────────────────────────────────
# OPTIONAL: Live NADRA Pakistan Verisys Gateway Integration
# If omitted, platform uses deterministic SANDBOX_VERISYS mode
# ─────────────────────────────────────────────────────────────
# NADRA_API_URL="https://verisys.nadra.gov.pk/api/v1/verify-citizen"
# NADRA_API_KEY="your-authorized-agency-bearer-token"
```

### Variable Reference Table

| Variable | Required | Default / Fallback | Purpose |
| :--- | :---: | :--- | :--- |
| `DATABASE_URL` | **Yes** | None (throws error if missing) | PostgreSQL connection URI used by `src/db/index.ts` and `drizzle.config.json`. |
| `AUTH_SECRET` | **Prod Yes** | Dev fallback key in `src/lib/auth.ts` | HS256 signing secret for HTTP-only `civitas_session` JWT cookies (`JWT_SECRET` alias also supported). |
| `FORCE_HTTPS` | No | `false` | When `NODE_ENV=production` and `FORCE_HTTPS=true`, sets the `Secure` attribute on auth cookies. |
| `NADRA_API_URL` | No | Sandbox Verisys engine | Official NADRA Verisys REST verification endpoint (`POST`). |
| `NADRA_API_KEY` | No | None | Bearer token sent in `Authorization` header to `NADRA_API_URL`. |
| `PORT` | No | `3000` | Port bound by `next start`. |

> **Important Note on `drizzle.config.json`:** In production with custom PostgreSQL credentials, update `dbCredentials.url` or verify `DATABASE_URL` is exported in your shell before running `npx drizzle-kit push`.

---

## 3. Linux Installation (Ubuntu / Debian & RHEL / Rocky)

### 3.1 Ubuntu 22.04 / 24.04 LTS & Debian 12

#### Step 1: Update system packages
```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git build-essential ca-certificates gnupg ufw
```

#### Step 2: Install Node.js 22 LTS
```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs

# Verify versions
node -v   # v22.x.x
npm -v    # 10.x.x
```

#### Step 3: Install & Start PostgreSQL 16
```bash
sudo apt install -y postgresql postgresql-contrib
sudo systemctl enable --now postgresql
sudo systemctl status postgresql --no-pager
```

#### Step 4: Create Database & Role
```bash
sudo -u postgres psql <<'SQL'
CREATE USER civitas_user WITH PASSWORD 'ReplaceWithStrongPassword!2026';
CREATE DATABASE app_db OWNER civitas_user ENCODING 'UTF8';
GRANT ALL PRIVILEGES ON DATABASE app_db TO civitas_user;
\c app_db
GRANT ALL ON SCHEMA public TO civitas_user;
SQL
```

*(For quick local testing using default credentials: `sudo -u postgres psql -c "ALTER USER postgres WITH PASSWORD 'postgres';" && sudo -u postgres createdb app_db`)*

#### Step 5: Deploy Application Files & Install Dependencies
```bash
sudo mkdir -p /opt/civitasroll
sudo chown -R $USER:$USER /opt/civitasroll
cd /opt/civitasroll

# Clone your repository OR extract project ZIP archive here
git clone <your-repo-url> .
# OR: unzip civitasroll-source.zip -d /opt/civitasroll

# Install exact dependencies cleanly
npm ci
# (Or if no lockfile changes: npm install)
```

#### Step 6: Configure `.env`, Push Schema & Seed Data
```bash
cat > /opt/civitasroll/.env <<EOF
DATABASE_URL="postgresql://civitas_user:ReplaceWithStrongPassword!2026@127.0.0.1:5432/app_db"
AUTH_SECRET="$(node -e "console.log(require('crypto').randomBytes(48).toString('hex'))")"
FORCE_HTTPS="false"
NODE_ENV="production"
EOF

chmod 600 /opt/civitasroll/.env

# Push Drizzle PostgreSQL tables (7 relational tables)
npx drizzle-kit push --force

# Seed initial Pakistan dataset (safe & idempotent)
npx tsx src/db/seed.ts
```

#### Step 7: Typecheck, Build & Start
```bash
npx next typegen
npm run typecheck
npm run build

# Quick test run
npm run start
```
Verify in another terminal:
```bash
curl -s http://127.0.0.1:3000/api/health
# Expected output: {"ok":true}
```

#### Step 8: Run Persistently via `systemd` Service (Recommended for Linux)
```bash
sudo tee /etc/systemd/system/civitasroll.service > /dev/null <<'UNIT'
[Unit]
Description=CivitasRoll Pakistan Electoral Registry (Next.js)
After=network.target postgresql.service
Requires=postgresql.service

[Service]
Type=simple
User=www-data
Group=www-data
WorkingDirectory=/opt/civitasroll
Environment=NODE_ENV=production
Environment=PORT=3000
EnvironmentFile=/opt/civitasroll/.env
ExecStart=/usr/bin/npm run start
Restart=always
RestartSec=5
StandardOutput=journal
StandardError=journal
SyslogIdentifier=civitasroll

[Install]
WantedBy=multi-user.target
UNIT

sudo chown -R www-data:www-data /opt/civitasroll
sudo systemctl daemon-reload
sudo systemctl enable --now civitasroll
sudo systemctl status civitasroll --no-pager

# View live application logs
sudo journalctl -u civitasroll -f
```

---

### 3.2 RHEL 9 / Rocky Linux 9 / AlmaLinux 9 / CentOS Stream

```bash
# 1. Install dependencies & Node.js 22
sudo dnf update -y
sudo dnf install -y curl git gcc-c++ make
curl -fsSL https://rpm.nodesource.com/setup_22.x | sudo bash -
sudo dnf install -y nodejs

# 2. Install & initialize PostgreSQL 16
sudo dnf install -y https://download.postgresql.org/pub/repos/yum/reporpms/EL-9-x86_64/pgdg-redhat-repo-latest.noarch.rpm
sudo dnf -qy module disable postgresql
sudo dnf install -y postgresql16-server postgresql16
sudo /usr/pgsql-16/bin/postgresql-16-setup initdb
sudo systemctl enable --now postgresql-16

# 3. Allow md5/scram-sha-256 local TCP auth in pg_hba.conf if needed
sudo sed -i 's/127\.0\.0\.1\/32.*ident/127.0.0.1\/32            scram-sha-256/' /var/lib/pgsql/16/data/pg_hba.conf
sudo systemctl reload postgresql-16

# 4. Open firewall ports (80/443 for Nginx, or 3000 for internal LAN)
sudo firewall-cmd --permanent --add-service=http
sudo firewall-cmd --permanent --add-service=https
sudo firewall-cmd --reload

# 5. Follow Steps 4–8 from Ubuntu section above to create DB, install npm packages, push schema, seed & build.
```

---

## 4. Windows Installation (Windows 10 / 11 & Windows Server)

All commands below use **Windows PowerShell (Run as Administrator)**.

### Step 1: Install Node.js 22 LTS & Git
Using `winget` (built into Windows 10/11 & Server 2022):
```powershell
winget install -e --id OpenJS.NodeJS.LTS
winget install -e --id Git.Git
```
*(Or download official installers from `https://nodejs.org/` and `https://git-scm.com/`.)*

Close and reopen PowerShell, then verify:
```powershell
node -v   # v22.x.x
npm -v    # 10.x.x
```

### Step 2: Install PostgreSQL 16 on Windows
```powershell
winget install -e --id PostgreSQL.PostgreSQL.16
```
*(Or use the EnterpriseDB graphical installer from `https://www.postgresql.org/download/windows/`.)*

During setup:
- Keep default port **`5432`**
- Keep default superuser **`postgres`**
- Record the superuser password you choose (e.g., `StrongWinPass!2026`)
- Add PostgreSQL binaries to System `PATH` (typically `C:\Program Files\PostgreSQL\16\bin`)

Verify PostgreSQL Windows Service is running:
```powershell
Get-Service postgresql*
# Ensure Status = Running
```

### Step 3: Create the `app_db` Database
```powershell
$env:PATH += ";C:\Program Files\PostgreSQL\16\bin"
psql -U postgres -h 127.0.0.1 -p 5432 -c "CREATE DATABASE app_db ENCODING 'UTF8';"
```
*(Enter your `postgres` password when prompted. Optionally create a dedicated user `civitas_user` with `CREATE USER civitas_user WITH PASSWORD '...';`.)*

### Step 4: Place Project Files & Install Dependencies
```powershell
New-Item -ItemType Directory -Force -Path C:\CivitasRoll | Out-Null
Set-Location C:\CivitasRoll

# Clone repository OR extract ZIP archive into C:\CivitasRoll
git clone <your-repo-url> .

# Install dependencies
npm install
```

### Step 5: Create `.env` File
```powershell
$secret = node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
@"
DATABASE_URL="postgresql://postgres:StrongWinPass!2026@127.0.0.1:5432/app_db"
AUTH_SECRET="$secret"
FORCE_HTTPS="false"
NODE_ENV="development"
PORT="3000"
"@ | Out-File -FilePath .env -Encoding utf8NoBOM
```

> **Tip:** Always use `utf8NoBOM` when generating `.env` on Windows PowerShell so `dotenv` reads the first key (`DATABASE_URL`) cleanly.

### Step 6: Push Database Schema & Seed Initial Data
```powershell
npx drizzle-kit push --force
npx tsx src/db/seed.ts
```
Verify seeded tables:
```powershell
psql -U postgres -h 127.0.0.1 -d app_db -c "\dt"
```

### Step 7: Run on Windows (Development vs Production)

**Development Mode (Hot Reload):**
```powershell
npm run dev
# Open http://localhost:3000
```

**Production Mode (Optimized Build):**
```powershell
npx next typegen
npm run typecheck
npm run build
npm run start
# Open http://localhost:3000
```

### Step 8: Run as a Background Windows Server Service (PM2)
```powershell
npm install -g pm2 pm2-windows-startup
pm2-startup install

Set-Location C:\CivitasRoll
pm2 start npm --name "civitasroll" -- run start
pm2 save
pm2 status
```

### Step 9: Allow Windows Firewall Access (for LAN Officers)
```powershell
New-NetFirewallRule -DisplayName "CivitasRoll Portal HTTP 3000" `
  -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow
```
*(For production HTTPS on Windows Server, place **Caddy** or **IIS URL Rewrite + ARR** with a TLS certificate in front of `http://127.0.0.1:3000` and set `FORCE_HTTPS="true"` in `.env`.)*

---

## 5. Web / Cloud Production Deployment

> **Camera / Biometric Note:** Browser webcam access for **Live Face Recognition** and **Portrait Snapshot Capture** requires a **secure context (`https://`)** on all non-localhost domains. Always enable SSL/TLS in production.

### Option A: Self-Hosted Linux VPS (Nginx + Let's Encrypt SSL + PM2)

Suitable for **DigitalOcean, AWS EC2, Hetzner, Azure VM, Oracle Cloud, or Pakistan Government Data Centers (NTC)**.

#### 1. Complete Linux steps 1–7 above on Ubuntu 24.04.

#### 2. Install PM2 Process Manager (alternative to `systemd`)
```bash
sudo npm install -g pm2
cd /opt/civitasroll
pm2 start npm --name "civitasroll" -- run start
pm2 save
pm2 startup systemd   # Run the generated sudo command
```

#### 3. Install & Configure Nginx Reverse Proxy
```bash
sudo apt install -y nginx certbot python3-certbot-nginx

sudo tee /etc/nginx/sites-available/civitasroll > /dev/null <<'NGINX'
server {
    listen 80;
    server_name voters.yourdomain.gov.pk;

    # Allow portrait photo uploads & CSV batch ingestion (up to 10 MB)
    client_max_body_size 10M;

    # Security Headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        proxy_read_timeout 60s;
    }
}
NGINX

sudo ln -sf /etc/nginx/sites-available/civitasroll /etc/nginx/sites-enabled/civitasroll
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
```

#### 4. Configure Firewall & Issue Free SSL Certificate
```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw --force enable

sudo certbot --nginx -d voters.yourdomain.gov.pk --non-interactive --agree-tos -m admin@yourdomain.gov.pk
```

#### 5. Enable Secure Cookies
Update `/opt/civitasroll/.env`:
```env
FORCE_HTTPS="true"
NODE_ENV="production"
```
Restart app:
```bash
pm2 restart civitasroll
# OR: sudo systemctl restart civitasroll
```

---

### Option B: Vercel + Managed PostgreSQL (Neon / Supabase / AWS RDS)

1. **Provision PostgreSQL**: Create a PostgreSQL 16 database on [Neon](https://neon.tech), [Supabase](https://supabase.com), Railway, or AWS RDS. Copy the pooled connection string (`?sslmode=require`).
2. **Push Source to GitHub / GitLab / Bitbucket**.
3. **Import in Vercel Dashboard**:
   - Framework Preset: **Next.js**
   - Build Command: `npm run build`
   - Node.js Version: **`22.x`**
4. **Configure Environment Variables in Vercel → Settings → Environment Variables**:
   - `DATABASE_URL` = your managed PostgreSQL URI
   - `AUTH_SECRET` = strong 96-char random hex string
   - `FORCE_HTTPS` = `true`
   - *(Optional)* `NADRA_API_URL` and `NADRA_API_KEY`
5. **Push Schema & Seed One Time from Local Terminal**:
   ```bash
   DATABASE_URL="postgresql://user:pass@host/db?sslmode=require" npx drizzle-kit push --force
   DATABASE_URL="postgresql://user:pass@host/db?sslmode=require" npx tsx src/db/seed.ts
   ```
6. **Deploy** and test `https://your-domain.vercel.app/api/health`.

---

### Option C: Docker & Docker Compose

Create a `Dockerfile` in the project root:

```dockerfile
FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/docs ./docs
COPY --from=builder /app/src/db ./src/db
COPY --from=builder /app/drizzle.config.json ./drizzle.config.json
COPY --from=builder /app/next.config.ts ./next.config.ts
EXPOSE 3000
CMD ["npm", "run", "start"]
```

Create a `docker-compose.yml`:

```yaml
services:
  db:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_USER: civitas
      POSTGRES_PASSWORD: ChangeMeStrongDbPass!2026
      POSTGRES_DB: app_db
    volumes:
      - pg_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U civitas -d app_db"]
      interval: 10s
      timeout: 5s
      retries: 5

  web:
    build: .
    restart: unless-stopped
    depends_on:
      db:
        condition: service_healthy
    ports:
      - "3000:3000"
    environment:
      DATABASE_URL: "postgresql://civitas:ChangeMeStrongDbPass!2026@db:5432/app_db"
      AUTH_SECRET: "replace-with-96-char-random-hex-secret"
      FORCE_HTTPS: "false"
      NODE_ENV: "production"

volumes:
  pg_data:
```

Launch, push schema, and seed:
```bash
docker compose up -d --build
docker compose exec web npx drizzle-kit push --force
docker compose exec web npx tsx src/db/seed.ts
```

---

## 6. Database Schema Push & Initial Seeding

| Command | Action |
| :--- | :--- |
| `npx drizzle-kit push --force` | Synchronizes all **7 PostgreSQL tables** & indexes from `src/db/schema.ts`. |
| `npx tsx src/db/seed.ts` | Idempotently inserts 3 RBAC officers, 12 Pakistan constituencies, 36 polling stations, 168 voters, 289 FRC family members, 8 transfer petitions, and 14 SHA-256 audit logs. Safe to re-run without creating duplicates. |
| `npx drizzle-kit studio` | Launches interactive local Drizzle database browser (development only). |

> **Auto-Seed Guard:** If the tables exist and are completely empty, API routes automatically invoke `ensureSeeded()` (`src/db/ensure-seed.ts`) once on first boot.

### Fresh Reset (Development / Demo Only — DESTRUCTIVE)
```bash
psql "$DATABASE_URL" -c "DROP TABLE IF EXISTS voter_family_members, transfer_requests, voters, polling_stations, constituencies, audit_logs, users CASCADE;"
npx drizzle-kit push --force
npx tsx src/db/seed.ts
```

---

## 7. Post-Installation Verification Checklist

Run the checks below after starting the server:

1. **Healthcheck**: `curl -sf http://127.0.0.1:3000/api/health` → `{"ok":true}`
2. **Row Count Check**:
   ```sql
   SELECT
     (SELECT count(*) FROM users)                AS users,
     (SELECT count(*) FROM constituencies)       AS constituencies,
     (SELECT count(*) FROM polling_stations)     AS stations,
     (SELECT count(*) FROM voters)               AS voters,
     (SELECT count(*) FROM voter_family_members) AS family_members,
     (SELECT count(*) FROM transfer_requests)    AS transfers,
     (SELECT count(*) FROM audit_logs)           AS audit_logs;
   ```
   Expected initial counts: `3 | 12 | 36 | 168 | 289 | 8 | 14`
3. **Web UI Pages (HTTP 200)**: `/`, `/constituencies`, `/constituencies/1`, `/voters`, `/polling-stations`, `/transfers`, `/reports`, `/analytics`, `/lookup`, `/audit`, `/docs`
4. **Officer Authentication**: Open the sidebar profile panel → verify sign-in with `admin@civitasroll.gov` / `CivitasAdmin2026!`
5. **Production Password Rotation**: Immediately change all default seeded officer passwords or provision new accounts before live election deployment.
6. **Side Menu Controls**: Verify the **Close Side Menu** button (`Ctrl+B` / `⌘B`) collapses/reopens the sidebar on desktop, and the **Scroll Up / Scroll Down** controls scroll the navigation rail smoothly.
7. **A4 PDF & Excel Reports (No Screen Print)**:
   - Open `/reports` → test **A4 Portrait** and **A4 Landscape** modes across **Screen View**, **Download Excel (.xlsx)**, **Open A4 PDF (Print)**, and **Download PDF (.pdf)**.
   - Confirm **`Printed by`**, **`Print time`**, and **`Page X of Y`** appear cleanly at the **top of every page** (no `window.print()` screen-print used).
   - Verify CLI smoke tests:
     ```bash
     curl -sI "http://127.0.0.1:3000/api/reports/export?report=voters-roll&format=pdf&orientation=landscape" | grep -i content-type
     # Expected: content-type: application/pdf

     curl -sI "http://127.0.0.1:3000/api/reports/export?report=voters-roll&format=xlsx&orientation=landscape" | grep -i content-type
     # Expected: content-type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
     ```
8. **Excel Upload & Template Download**:
   - Open `/voters` → click **Upload Excel** → click **Download Template (.xlsx)** → inspect both `Import_Data` and `Instructions_&_Codes` tabs → test uploading `.xlsx` workbook and viewing the live parsed preview.
9. **Public CNIC Lookup**: Visit `/lookup` and test `61101-4829104-1` (confirm middle CNIC digits and mobile number are masked, and download the A4 e-CNIC PDF slip).
10. **Strict Zero-Deprecated-API, Lint & Zero-Screen-Print Check**:
    ```bash
    node scripts/check-deprecated.mjs
    npm run lint
    npx next typegen
    npm exec tsc -- --noEmit --pretty false
    npm run build
    ```
    Expected: `0` deprecated calls/types/properties, `0` `window.print()` calls, `0` ESLint errors, clean TypeScript & production build.

---

## 8. Backup, Restore & Routine Upgrades

### Automated Daily PostgreSQL Backup (Linux Cron)
```bash
sudo mkdir -p /var/backups/civitasroll

# Manual compressed backup
pg_dump "$DATABASE_URL" -Fc -f "/var/backups/civitasroll/civitasroll-$(date +%Y%m%d-%H%M).dump"

# Add daily 02:00 AM cron job with 30-day retention
(crontab -l 2>/dev/null; echo "0 2 * * * pg_dump 'postgresql://civitas_user:PASS@127.0.0.1:5432/app_db' -Fc -f /var/backups/civitasroll/db-\$(date +\%F).dump && find /var/backups/civitasroll -name '*.dump' -mtime +30 -delete") | crontab -
```

### Windows Scheduled Backup (PowerShell)
```powershell
$stamp = Get-Date -Format "yyyyMMdd-HHmm"
pg_dump -U postgres -h 127.0.0.1 -Fc -f "C:\Backups\civitasroll-$stamp.dump" app_db
```

### Restore From Backup
```bash
pg_restore -U civitas_user -h 127.0.0.1 -d app_db --clean --if-exists /var/backups/civitasroll/db-2026-04-19.dump
```

### Zero-Downtime Routine Upgrade Steps
```bash
cd /opt/civitasroll
pg_dump "$DATABASE_URL" -Fc -f "/var/backups/civitasroll/pre-upgrade-$(date +%F-%H%M).dump"
git pull origin main
npm ci
npx drizzle-kit push
npx next typegen
npm run typecheck
npm run build
sudo systemctl restart civitasroll   # or: pm2 reload civitasroll
```

---

## 9. Troubleshooting Matrix

| Symptom | Likely Cause | Resolution |
| :--- | :--- | :--- |
| `Error: DATABASE_URL is required` | Missing `.env` file or UTF-8 BOM on Windows | Create `.env` in root directory (on Windows save as `utf8NoBOM`). |
| `ECONNREFUSED 127.0.0.1:5432` | PostgreSQL service stopped | Linux: `sudo systemctl start postgresql` · Windows: `Start-Service postgresql*`. |
| `/api/health` returns `500` | Database credentials wrong or DB `app_db` missing | Test with `psql "$DATABASE_URL" -c "select 1"`. Create `app_db` if absent. |
| Webcam blocked in Face Recognition | Accessed over plain `http://` on remote IP | Serve over `https://` via Nginx + Certbot or localhost (`http://localhost:3000`). |
| `413 Request Entity Too Large` on photo / `.xlsx` upload | Nginx default 1 MB upload cap | Set `client_max_body_size 10M;` in Nginx `server` block and reload. |
| Large `.xlsx` or `.pdf` report download times out | Slow proxy timeout | Ensure `proxy_read_timeout 60s;` (or `120s` for 50k+ rolls) is set in Nginx. |
| PDF generation module bundling error on custom build | Missing `serverExternalPackages` | Keep `serverExternalPackages: ["exceljs", "jspdf", "jspdf-autotable"]` in `next.config.ts`. |
| Auth cookies not sticking on HTTP LAN | `FORCE_HTTPS="true"` set without TLS | Set `FORCE_HTTPS="false"` for internal HTTP testing; enable only behind HTTPS. |
| `403 Forbidden` on saving voter | Signed in as **Compliance Auditor** (`AUDITOR`) | Switch to `CHIEF_ADMIN` or `DISTRICT_OFFICER` via the Officer Portal modal. |
| Urdu `معذوری` garbled in Excel CSV | Opened without UTF-8 encoding | Platform prepends UTF-8 BOM automatically; open via Excel *Data → From Text/CSV (UTF-8)*. |
| Port `3000` already in use | Previous Node process active | Linux: `fuser -k 3000/tcp` · Windows: `Get-NetTCPConnection -LocalPort 3000 \| Stop-Process -Id {$_.OwningProcess} -Force` or run with `PORT=3001`. |

---

*CivitasRoll Pakistan · Electoral Commission Platform Documentation · Revision 2026-R4*
