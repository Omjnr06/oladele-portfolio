# magbadelojr.com

Oladele (Junior) Magbadelo's portfolio. Next.js 16 (App Router, Turbopack), React 19, Tailwind v4 and framer-motion, deployed on Vercel.

The site ships in three looks, called packs, built on the same content:

- **Paper** (default): a student's notebook with ruled pages, handwritten notes and a real page curl between pages.
- **Terminal** (id `modern`): the original dark terminal design, with 10 colour tones.
- **Windows** (desktop only): a hand-drawn Windows 7 tribute where every page opens as a draggable window.

A first-time visitor picks a look in the boot menu. After that, the Theme menu, Ctrl K and "Compare versions" switch it.

## Pages

| Route | What it is |
| --- | --- |
| `/` | Home: intro, experience, featured projects, gallery, music spotlight, "On repeat" (Spotify top 10) |
| `/resume` | Resume |
| `/projects`, `/projects/[slug]` | Project browser and case studies |
| `/music` | Music canvas: draggable board of clips, photos and Spotify songs (phones get a tabbed grid) |
| `/grind` | Live internship board (data from the Grind repo); owner view unlocks with the dashboard key |
| `/stats`, `/lab` | Owner only (404 for everyone else) |

## Run it

```bash
npm install
npm run dev            # http://localhost:3000
npm run build          # also runs check-content, check-contrast and build-themes
npm run test:smoke     # Playwright smoke tests (desktop + phone) on :3100
```

Don't run `npm run build` while the dev server is running. Stop any old `next start` on :3100 before running the tests, because Playwright reuses it. If the build runs out of memory, use `NODE_OPTIONS=--max-old-space-size=3072`.

Other scripts:

| Script | What it does |
| --- | --- |
| `npm run gen-media` | Builds music thumbnails, hover snippets and spotlight loops (needs ffmpeg) |
| `npm run compress-media` | Compresses source media |
| `npm run perf` | Transferred KB per route on first load, saved to `perf/` |
| `npm run test:visual` | Screenshot comparisons (`test:visual:baseline` to refresh) |
| `npm run spotify:auth` | One-time Spotify login that prints `SPOTIFY_REFRESH_TOKEN` |

## Environment variables

Set these in `.env.local` locally and in Vercel. Every feature degrades gracefully when its variables are missing.

| Variable | Used for |
| --- | --- |
| `DASHBOARD_SECRET` | Owner key for `/grind`, `/stats`, `/lab` |
| `NOTION_TOKEN`, `NOTION_DB_ID` | Owner application tracking on `/grind` (Notion database) |
| `GRIND_REVALIDATE_SECRET` | Lets the Grind cron refresh the cached feed (`/api/grind/revalidate`) |
| `GITHUB_FEED_TOKEN` | Optional: higher GitHub rate limit for the recent activity feed |
| `TRACK_SECRET` | Lets external tools log an application to Notion (`/api/track`) |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Site analytics (`/stats`, look picks) |
| `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_REFRESH_TOKEN` | Spotify top 10 (falls back to a static playlist) |

## Where things live

- `src/content/`: all site text and data. See `src/content/README.md`.
- `src/app/music/`: the music page. See `src/app/music/README.md`.
- `src/lib/themes.js`, `src/lib/themeScript.js`: packs, tones, defaults and the no-flash script.
- `src/app/components/win/`: the Windows shell and its apps.
- `src/app/components/paper/`: Paper extras (notebook boot, page curl, rule snapping).
- `tests/smoke/`: Playwright tests. `helpers.mjs` has `asTerminal` for Terminal-specific tests.

The full design history and decisions are in the context docs, kept outside the repo: `context-portfolio-site.md`, `context-theme-packs.md`, `context-music-page.md` and `context-internship-pipeline.md`.
