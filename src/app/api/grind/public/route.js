import { getFeed } from "@/app/grind/lib/feed";
import { reelRows } from "@/app/grind/lib/reel";
import { publicNumbers } from "@/lib/grind/data/publicNumbers";

// What the portfolio shows about Grind outside /grind (the case study and the project card): the board
// reel and the public totals. Cached at the edge for 15 minutes, the feed's own refresh interval.
export const dynamic = "force-dynamic";

export async function GET() {
  const [feed, numbers] = await Promise.all([getFeed(), publicNumbers().catch(() => [])]);
  return Response.json(
    { total: feed.rows.length, reel: reelRows(feed.rows, Date.now()), numbers },
    { headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600" } },
  );
}
