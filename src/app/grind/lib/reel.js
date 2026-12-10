import { hydrateRows } from "./rows.js";
import { ago } from "./filters.js";

const REEL_ROWS = 24;

/** The board reel's rows: the newest software roles, one per company so a single company's flood doesn't fill it. */
export function reelRows(rows, now) {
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
