import { rpc, supabaseConfigured } from "@/lib/supabase";
import { usageStats } from "./usage";
import { pickPublic } from "../publicPick";

/** Times someone opened a posting's Apply link from the board (anonymous click counts, no identifier). */
async function applyLinksOpened() {
  if (!supabaseConfigured()) return null;
  try {
    const rows = await rpc("site_stats");
    return rows.filter((r) => r.event_type === "grind_click" && r.event_name === "apply_opened").reduce((n, r) => n + Number(r.total), 0);
  } catch {
    return null;
  }
}

/** The public totals: counts only, never anyone's details, and only numbers of 10 or more. */
export async function publicNumbers() {
  const [usage, opened] = await Promise.all([usageStats(), applyLinksOpened()]);
  return pickPublic(usage, opened);
}
