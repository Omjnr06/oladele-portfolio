import { getFeed } from "../../lib/feed";
import { getUser } from "@/lib/grind/session";
import { accountsOn } from "@/lib/grind/access";
import { pool } from "@/lib/grind/db";
import { withUser } from "@/lib/grind/data/tx";
import * as settingsData from "@/lib/grind/data/settings";
import { livePicks } from "@/lib/grind/fields";
import { NAME } from "@/lib/grind/brand";
import { FOR_YOU, parseParams } from "../../lib/filters";
import GrindBoard from "../../components/GrindBoard";

export const metadata = {
  title: `Open roles | ${NAME}`,
  description: "Live board of internship and new-grad roles across the US, Canada and the UK, refreshed every 15 minutes.",
};

// The signed-in person's saved tracks, read here so "For you" is already selected on first paint.
// A failure just means no picks this time: the board still works.
async function loadSettings(account) {
  if (!account || !accountsOn()) return null;
  try {
    return await withUser(pool, account.id, (tx) => settingsData.get(tx));
  } catch (e) {
    console.error("[grind] couldn't load settings for the board:", e.message);
    return null;
  }
}

export default async function GrindPage({ searchParams }) {
  const sp = await searchParams;
  const [feed, account] = await Promise.all([getFeed(), getUser()]);
  const settings = await loadSettings(account);
  const home = livePicks(settings?.tracks).length ? FOR_YOU : "all";
  return (
    <GrindBoard feed={feed} account={account} settings={settings} home={home}
      initial={parseParams(sp, home)} pickTracks={sp.pick === "tracks"} />
  );
}
