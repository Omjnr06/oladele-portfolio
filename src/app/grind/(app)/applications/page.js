import { notFound, redirect } from "next/navigation";
import { accountsOn } from "@/lib/grind/access";
import { getUser } from "@/lib/grind/session";
import { getFeed } from "../../lib/feed";
import ApplicationsView from "../../components/ApplicationsView";

export const metadata = {
  title: "Your applications | Grind",
  robots: { index: false, follow: false },
};

export default async function ApplicationsPage({ searchParams }) {
  if (!accountsOn()) notFound();
  const sp = await searchParams;
  const user = await getUser();
  if (!user) redirect(`/grind/login?next=${encodeURIComponent("/grind/applications")}`);
  const feed = await getFeed();
  const show = sp.log !== undefined ? "log" : typeof sp.show === "string" ? sp.show.slice(0, 64) : null;
  // The feed is only here for autofill (company and role suggestions in the Log form).
  return <ApplicationsView feedRows={feed.rows} show={show} />;
}
