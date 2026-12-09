import { getFeed } from "../lib/feed";
import { getUser } from "@/lib/grind/session";
import { parseParams } from "../lib/filters";
import GrindBoard from "../components/GrindBoard";

export const metadata = {
  title: "Grind — Open Roles | Oladele Magbadelo",
  description: "Live board of internship and new-grad roles across the US, Canada and the UK, refreshed every 15 minutes.",
};

export default async function GrindPage({ searchParams }) {
  const sp = await searchParams;
  const [feed, account] = await Promise.all([getFeed(), getUser()]);
  const deleted = sp.deleted === "1" && !account;
  return (
    <>
      {deleted && (
        <p role="status" className="mb-8 rounded-[10px] border border-line bg-panel px-4 py-3 text-sm text-fg/85 paper:rounded-[4px]">
          Your Grind account and everything in it has been deleted.
        </p>
      )}
      <GrindBoard feed={feed} account={account} initial={parseParams(sp)} />
    </>
  );
}
