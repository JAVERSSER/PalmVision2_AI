# PalmVision AI (palmvision-ai2)

Free AI palm reading and astrology. Fill in a form, read the full reading on the page and download it as a PDF. No accounts, no email, no payments, and **nothing is stored**: there is no database, no file storage and no email service. English and Khmer.

## Run it locally

**Requirements:** Node 20.6+.

```bash
npm install
cp .env.example .env.local      # then edit .env.local (see below)
npm run dev                     # http://localhost:3000
```

### Minimum `.env.local` for local development

| Variable | Local value |
|---|---|
| `MOCK_AI` | `1` uses canned AI answers with no API key. Set to `0` and add `ANTHROPIC_API_KEY` for real readings |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Keep the test keys from `.env.example` (they always pass) |

`UPSTASH_*` can stay empty locally: rate limits are skipped in development. In production it is required, and missing Upstash makes rate limits **reject** requests.

### Useful commands

```bash
npm run typecheck              # TypeScript
npm run lint
npm run build                  # production build
npm run pdf:sample -- /tmp     # render sample EN + KM report PDFs
```

## Deploy (Vercel)

1. Import the repo into Vercel.
2. Add **Upstash Redis** from the Vercel Marketplace (rate limiting by IP).
3. Add the remaining variables from `.env.example`: `ANTHROPIC_API_KEY`, Turnstile production keys, `NEXT_PUBLIC_SITE_URL`, `EMAIL_REPLY_TO` (contact address shown on the site).

Function time limits: `/api/palm`, `/api/birth-chart` and `/api/compatibility` write the full reading inside the request and may take up to 300 s with the real AI. Use a Vercel plan that allows this.

## How it works

```
Browser ──► /api/palm ─ validate (zod) → captcha → IP rate limit
                       → Claude vision quick analysis (photo kept in memory only)
                       → Claude writes the full reading (structured JSON)
                       ◄─ 3 insights + full reading → shown on the page
Browser ──► /api/report-pdf ─ { reading, type, locale } → PDF download (react-pdf)
/horoscope/[sign] ─ today's 12 signs written on the first visit of the day,
                    kept in the Next.js data cache (no database)
```

| Path | What |
|---|---|
| `src/app/[locale]/…` | Pages (English at `/`, Khmer at `/km/…`) |
| `src/app/api/…` | Route handlers (palm, birth-chart, compatibility, places, report-pdf) |
| `src/components/report/ReadingPreview.tsx` | Full reading on the page + Download PDF button |
| `src/lib/claude.ts` | All Claude prompts (safety rules included) and structured outputs |
| `src/lib/astro.ts` | Swiss Ephemeris chart calculation (Moshier ephemeris, no data files needed) |
| `src/lib/pdf.tsx` | PDF report (react-pdf) |
| `src/lib/horoscopes.ts` | Daily horoscopes, cached per day |
| `messages/en.json`, `messages/km.json` | All UI copy |

### AI

- Model: `claude-opus-5-5` (override with `CLAUDE_MODEL`). Low effort for the quick in-request steps, medium for full reports.
- Responses are structured outputs validated with Zod. Server-side refusal fallbacks are enabled (`fallbacks: "default"`).
- Every prompt includes the safety rules: no health, death or lifespan predictions, no fearful claims, no financial, medical or legal advice, and a positive, reflective tone grounded in the user's data.

### Khmer notes

- The UI uses Kantumruy Pro. PDFs use Noto Sans Khmer.
- react-pdf mis-wraps Khmer, so `pdf.tsx` lays Khmer text out word by word: ICU word segmentation, flex-wrap, and zero-width padding. Check the result with `npm run pdf:sample`.
- The server image generator (next/og) can't shape Khmer. The share card is therefore drawn in the browser (`src/lib/share-card.ts`), and the OG image uses English text.

### Privacy

- Nothing is stored. Palm photos exist only in memory for the length of one request.
- Uploaded images are re-encoded in the browser, which strips EXIF (including GPS).
- The reading lives only in the browser tab; closing it loses the reading unless the PDF was downloaded.

For reflection and entertainment. Not financial, medical or legal advice.
