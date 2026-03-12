# Sopeng.Cloud API

REST API untuk kebutuhan website anime, dengan sumber data dari proses scraping + parsing Kuramanime.

Project ini menyediakan:

- endpoint home anime
- endpoint list anime + detail anime
- endpoint list episode
- endpoint link nonton + download per episode
- endpoint sinkronisasi data (manual + scheduler)

## Base URL

- Local: `http://localhost:3000/api`
- Production (contoh): `https://sopeng.cloud/api`

## Stack

- Node.js + Express
- Prisma ORM
- MariaDB/MySQL (cocok untuk XAMPP)
- Playwright (Cloudflare-aware via CDP)
- Cheerio parser

## Setup Cepat

1. Install dependency

```bash
npm install
```

2. Copy env

```bash
copy .env.example .env
```

3. Pastikan `DATABASE_URL` benar (contoh XAMPP)

```env
DATABASE_URL="mysql://root:@localhost:3306/kuramanime_api"
```

4. Generate Prisma client + push schema

```bash
npm run db:generate
npm run db:push
```

5. Jalankan API

```bash
npm run dev
```

6. Jalankan worker scheduler (terminal terpisah)

```bash
npm run worker
```

## Cloudflare / CDP (Wajib Kalau Mode `SCRAPER_MODE=cdp`)

Sebelum melakukan sync, buka Chrome manual:

```bash
"C:\Program Files\Google\Chrome\Application\chrome.exe" --remote-debugging-port=9222 --user-data-dir="C:\Users\yarad\Documents\kuramanime-playwright\chrome-manual-profile"
```

Lalu buka Kuramanime di Chrome tersebut dan loloskan challenge Cloudflare.

## Format Response

Response sukses umumnya:

```json
{
  "ok": true,
  "result": {}
}
```

Atau untuk data list/detail:

```json
{
  "data": []
}
```

## Dokumentasi Endpoint

### 1) Health Check

- Method: `GET`
- URL: `/health`

Contoh:

```bash
curl "http://localhost:3000/api/health"
```

### 2) Home Section

- Method: `GET`
- URL: `/home`
- Kegunaan: ambil data section homepage (Sedang Tayang, Selesai Tayang, Film, dst)

Contoh:

```bash
curl "http://localhost:3000/api/home"
```

### 3) List Anime

- Method: `GET`
- URL: `/anime`
- Query opsional: `q` (search judul/slug)

Contoh:

```bash
curl "http://localhost:3000/api/anime"
curl "http://localhost:3000/api/anime?q=no%20game"
```

### 4) Detail Anime

- Method: `GET`
- URL: `/anime/:slug`
- Kegunaan: detail anime + relasi episode + genre

Contoh:

```bash
curl "http://localhost:3000/api/anime/no-game-no-life"
```

### 5) Episode per Anime

- Method: `GET`
- URL: `/anime/:slug/episodes`

Contoh:

```bash
curl "http://localhost:3000/api/anime/no-game-no-life/episodes"
```

### 6) Link Nonton & Download per Episode

- Method: `GET`
- URL: `/episodes/:id/links`

Contoh:

```bash
curl "http://localhost:3000/api/episodes/1/links"
```

## Endpoint Sinkronisasi (Admin/Internal)

Gunakan endpoint ini untuk mengisi/update database dari source scraping.

### 7) Sync Home

- Method: `POST`
- URL: `/sync/home`

```bash
curl -X POST "http://localhost:3000/api/sync/home" -H "Content-Type: application/json"
```

### 8) Sync Detail Anime

- Method: `POST`
- URL: `/sync/anime`
- Body JSON:

```json
{
  "url": "https://v17.kuramanime.ink/anime/4463/no-game-no-life"
}
```

Contoh:

```bash
curl -X POST "http://localhost:3000/api/sync/anime" ^
  -H "Content-Type: application/json" ^
  -d "{\"url\":\"https://v17.kuramanime.ink/anime/4463/no-game-no-life\"}"
```

### 9) Sync Link Episode

- Method: `POST`
- URL: `/sync/episode`
- Body JSON:

```json
{
  "url": "https://v17.kuramanime.ink/anime/4201/koala-enikki/episode/24"
}
```

Contoh:

```bash
curl -X POST "http://localhost:3000/api/sync/episode" ^
  -H "Content-Type: application/json" ^
  -d "{\"url\":\"https://v17.kuramanime.ink/anime/4201/koala-enikki/episode/24\"}"
```

## Alur Integrasi ke Website Kamu

1. Jalankan sync home (`/sync/home`)
2. Untuk anime yang ingin dilengkapi, panggil `/sync/anime`
3. Untuk episode tertentu, panggil `/sync/episode`
4. Di frontend, konsumsi:
   - homepage: `/home`
   - halaman anime: `/anime/:slug`
   - halaman watch/download: `/episodes/:id/links`

## Catatan Penting

- Endpoint `sync/*` sebaiknya diproteksi (API key/JWT/IP allowlist) sebelum production.
- Struktur HTML source bisa berubah kapan saja; parser perlu maintenance berkala.
- Gunakan cache di layer API/frontend agar load lebih ringan.

## Contoh Fetch di Frontend

```js
const baseUrl = "https://sopeng.cloud/api";

export async function getHomeData() {
  const res = await fetch(`${baseUrl}/home`);
  if (!res.ok) throw new Error("Gagal ambil data home");
  return res.json();
}
```
