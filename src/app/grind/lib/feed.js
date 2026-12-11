import { regionsFor, seasonFor } from "./normalize";

export const FEED_TAG = "grind-feed";

// grind-backend publishes open_roles.json as the only commit on its `feed` branch every run. (Until
// Dec 10 2026 this read the old bot's `bot-state` branch in Omjnr06/Grind; the two matched daily in
// shadow comparisons before the switch, and that branch is kept as an archive.)
// The GitHub API serves the file fresh. raw.githubusercontent.com sits behind a ~5-minute CDN
// cache, so it's only the fallback (e.g. if the API rate-limits us).
const API_URL = "https://api.github.com/repos/Omjnr06/grind-backend/contents/open_roles.json?ref=feed";
const RAW_URL = "https://raw.githubusercontent.com/Omjnr06/grind-backend/feed/open_roles.json";

// Backstop only: grind-backend calls /api/grind/revalidate after every run, which expires this immediately.
const CACHE = { next: { revalidate: 900, tags: [FEED_TAG] } };

// A posting's text can carry a raw control character (copied from a job site), which JSON forbids
// inside strings, so one bad title would fail the whole parse. JSON never needs them outside strings
// either (spaces do the same job), so swap every one for a space before parsing.
const CONTROL = /[\u0000-\u001f]/g;
const parseFeed = (text) => JSON.parse(text.replace(CONTROL, " "));

async function fetchFeedJson() {
  const headers = { Accept: "application/vnd.github.raw+json", "X-GitHub-Api-Version": "2022-11-28" };
  const token = process.env.GITHUB_FEED_TOKEN;
  if (token) headers.Authorization = `Bearer ${token}`;
  try {
    const res = await fetch(API_URL, { ...CACHE, headers });
    if (res.ok) return parseFeed(await res.text());
    console.warn(`[grind feed] GitHub API returned HTTP ${res.status}; falling back to raw`);
  } catch (e) {
    console.warn(`[grind feed] GitHub API failed (${e.message}); falling back to raw`);
  }
  const res = await fetch(RAW_URL, CACHE);
  if (!res.ok) throw new Error(`The pipeline feed returned HTTP ${res.status}`);
  return parseFeed(await res.text());
}

export async function getFeed() {
  try {
    const data = await fetchFeedJson();
    const rows = (data.roles || []).map((r) => [
      r.tier, r.track || "swe", r.company, r.title, r.location, regionsFor(r.location), seasonFor(r.season), r.source, r.url,
      r.first_seen ? Date.parse(r.first_seen) : 0,
    ]);
    return { generatedAt: data.generated_at || null, rows, error: null };
  } catch (e) {
    return { generatedAt: null, rows: [], error: e.message || "Couldn't reach the pipeline feed" };
  }
}
