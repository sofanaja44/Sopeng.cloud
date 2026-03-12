# Kuramanime REST API Starter

Backend ini menyiapkan pipeline:

1. Scraper Kuramanime (Playwright + Cloudflare-aware)
2. Parser data anime/episode/link
3. Database PostgreSQL (Prisma)
4. REST API untuk website anime kamu
5. Scheduler untuk auto-sync home

## Setup

1. Copy env:

   ```bash
   copy .env.example .env
   ```

2. Isi `DATABASE_URL` di `.env`

3. Generate Prisma client + schema database:

   ```bash
   npm run db:generate
   npm run db:push
   ```

4. Jalankan API:

   ```bash
   npm run dev
   ```

5. Jalankan worker scheduler:

   ```bash
   npm run worker
   ```

## Mode scraper

Default `SCRAPER_MODE=cdp`, jadi sebelum sync buka Chrome manual:

```bash
"C:\Program Files\Google\Chrome\Application\chrome.exe" --remote-debugging-port=9222 --user-data-dir="C:\Users\yarad\Documents\kuramanime-playwright\chrome-manual-profile"
```

Lalu selesaikan challenge Cloudflare di browser itu.

## Endpoint

- `GET /api/health`
- `GET /api/home`
- `GET /api/anime?q=keyword`
- `GET /api/anime/:slug`
- `GET /api/anime/:slug/episodes`
- `GET /api/episodes/:id/links`

Sync endpoint:

- `POST /api/sync/home`
- `POST /api/sync/anime` body `{ "url": "https://v17.kuramanime.ink/anime/..." }`
- `POST /api/sync/episode` body `{ "url": "https://v17.kuramanime.ink/anime/.../episode/..." }`
