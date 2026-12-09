import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { accountsMode, safeNext } from "@/lib/grind/access";
import { getUser } from "@/lib/grind/session";
import SiteNav from "../../components/SiteNav";
import LoginPanel from "./LoginPanel";
import { NAME } from "@/lib/grind/brand";

export const metadata = {
  title: `Sign in | ${NAME}`,
  robots: { index: false, follow: false },
};

export default async function LoginPage({ searchParams }) {
  await connection();
  const mode = accountsMode();
  if (mode === "off") notFound();
  const sp = await searchParams;
  const next = safeNext(sp.next);
  if (await getUser()) redirect(next);
  const error = typeof sp.error === "string" ? sp.error.slice(0, 64) : null;
  return (
    <main className="relative flex min-h-screen w-full flex-row bg-ink text-fg selection:bg-accent selection:text-ink">
      <SiteNav page="grind" />
      <div className="paper-page relative min-w-0 flex-1 overflow-x-clip">
        <div aria-hidden className="bg-journal-dots pointer-events-none absolute inset-0 opacity-60 paper:hidden" />
        <div className="relative mx-auto max-w-6xl px-4 pb-24 pt-12 md:px-8 md:pt-16">
          <LoginPanel next={next} error={error} beta={mode === "beta"} />
        </div>
      </div>
    </main>
  );
}
