# Kill everything, clean up, restart
killall -9 node 2>/dev/null; rm -f services/dashboard/.next/dev/lock; sleep 1; npm run dev

# HR Automation — Monorepo

A Node.js + TypeScript monorepo to automate the full hiring pipeline.

## Services

| Service | Description |
|---------|-------------|
| `whatsapp` | Collects & parses resumes from WhatsApp (Baileys) |
| `linkedin` | Scrapes candidate profiles via Apify |
| `job-posting` | Posts jobs to LinkedIn, Indeed, Naukri, Apna |
| `shortlisting` | AI-based candidate scoring & ranking |
| `communication` | Sends DMs to candidates (WhatsApp + Email) |
| `api` | REST API for the HR dashboard |

## Setup

### 1. Clone
```bash
git clone <repo-url>
cd hr-automation
```

### 2. Configure credentials
```bash
cp .env.example .env
# Edit .env and fill in all credentials
```

### 3. Start infrastructure
```bash
docker-compose up -d postgres redis
```

### 4. Install dependencies
```bash
npm install
```

### 5. Run DB migrations
```bash
npm run db:migrate
```

### 6. Start all services (dev mode)
```bash
npm run dev
```

### Or start specific service
```bash
cd services/whatsapp && npm run dev
```

## First-time WhatsApp Setup
1. Run the whatsapp service
2. Scan the QR code with HR's WhatsApp
3. Session is saved in `services/whatsapp/wa-session/`
4. Future restarts won't need QR scan

## Credential Reference

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string |
| `REDIS_URL` | Redis connection string |
| `ANTHROPIC_API_KEY` | Claude API for resume parsing |
| `APIFY_API_TOKEN` | Apify for LinkedIn scraping |
| `WA_BUSINESS_TOKEN` | Meta Cloud API for outreach |
| `S3_ACCESS_KEY` / `S3_SECRET_KEY` | File storage credentials |

## Tech Stack
- **Runtime:** Node.js + TypeScript
- **Database:** PostgreSQL + Prisma ORM
- **Queue:** Bull + Redis
- **WhatsApp:** Baileys (receive) + Meta Cloud API (send)
- **LinkedIn:** Apify
- **AI Parsing:** Claude (claude-3-5-haiku)
- **File Storage:** AWS S3 / Cloudflare R2
- **Monorepo:** npm workspaces + Turborepo
