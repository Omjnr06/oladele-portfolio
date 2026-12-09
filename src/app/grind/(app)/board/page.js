import { getFeed } from "../../lib/feed";
import { getUser } from "@/lib/grind/session";
import { NAME } from "@/lib/grind/brand";
import { parseParams } from "../../lib/filters";
import GrindBoard from "../../components/GrindBoard";

export const metadata = {
  title: `Open roles | ${NAME}`,
  description: "Live board of internship and new-grad roles across the US, Canada and the UK, refreshed every 15 minutes.",
};

export default async function GrindPage({ searchParams }) {
  const sp = await searchParams;
  const [feed, account] = await Promise.all([getFeed(), getUser()]);
  return <GrindBoard feed={feed} account={account} initial={parseParams(sp)} />;
}
