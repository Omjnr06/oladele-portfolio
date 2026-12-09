import { redirect } from "next/navigation";
import { connection } from "next/server";
import { accountsMode } from "@/lib/grind/access";
import { NAME, PITCH } from "@/lib/grind/brand";
import { getUser } from "@/lib/grind/session";
import SiteNav from "../components/SiteNav";
import { getFeed } from "./lib/feed";
import { hydrateRows } from "./lib/rows";
import { ago } from "./lib/filters";
import { Landing } from "./components/Landing";

export const metadata = {
  title: `${NAME}: ${PITCH.replace(/\.$/, "")}`,
  description: "Every internship and new-grad role from 7 public trackers in one place, refreshed every 15 minutes. Mark what you apply to and track every application.",
};

const BOARD = "/grind/board";
const REEL_ROWS = 24;

// Params that only style the page (?theme=...) stay here; anything else is a board link from before
// the board moved to /grind/board (alert emails, shared filters), so it goes straight there.
const STYLE_PARAMS = new Set(["theme"]);

/** The newest software roles, one per company so a single company's flood doesn't fill the reel. */
function reelRows(rows, now) {
  const seen = new Set();
  const out = [];
  for (const r of hydrateRows(rows).filter((x) => x.track === "swe").sort((a, b) => b.seen - a.seen)) {
    if (seen.has(r.ck)) continue;
    seen.add(r.ck);
    const named = r.regions.filter((g) => g !== "Elsewhere");
    out.push({ id: r.id, company: r.company, title: r.title, where: named.slice(0, 2).join(" · ") || r.location || "", age: r.seen ? ago(r.seen, now) : "" });
    if (out.length === REEL_ROWS) break;
  }
  return out;
}

/** What the landing page shows about the feed, as of this request. */
function summarise(feed) {
  const now = Date.now();
  const genTs = feed.generatedAt ? Date.parse(feed.generatedAt) : Math.max(0, ...feed.rows.map((r) => r[9] || 0));
  return {
    total: feed.rows.length,
    updated: genTs ? ago(genTs, now) : null,
    live: !!genTs && now - genTs < 45 * 6e4,
    reel: reelRows(feed.rows, now),
  };
}

export default async function GrindHome({ searchParams }) {
  await connection();
  const sp = await searchParams;
  const keep = new URLSearchParams();
  let boardLink = false;
  for (const [k, v] of Object.entries(sp)) {
    if (k === "deleted") continue;
    for (const one of [v].flat()) {
      if (!STYLE_PARAMS.has(k)) boardLink = true;
      keep.append(k, one);
    }
  }
  const qs = keep.toString();
  const [account, feed] = await Promise.all([getUser(), getFeed()]);
  if (boardLink || account) redirect(`${BOARD}${qs ? `?${qs}` : ""}`);

  const { total, updated, live, reel } = summarise(feed);
  return (
    <main className="relative flex min-h-screen w-full flex-row bg-ink text-fg selection:bg-accent selection:text-ink">
      <SiteNav page="grind" />
      <div className="paper-page relative min-w-0 flex-1 overflow-x-clip">
        <div aria-hidden className="bg-journal-dots pointer-events-none absolute inset-0 opacity-60 paper:hidden" />
        <Landing
          mode={accountsMode()}
          total={total}
          updated={updated}
          live={live}
          reel={reel}
          deleted={sp.deleted === "1"}
        />
      </div>
    </main>
  );
}
