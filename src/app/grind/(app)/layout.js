import { getUser } from "@/lib/grind/session";
import { accountsOn } from "@/lib/grind/access";
import SiteNav from "../../components/SiteNav";
import { GrindHeader } from "../components/GrindHeader";
import { GrindFrame } from "../components/GrindFrame";
import { GrindFooter } from "../components/GrindFooter";

// Board and Applications share this frame, so the header (and its tab indicator) stays put while
// the page under it changes.
export default async function GrindLayout({ children }) {
  const account = await getUser();
  return (
    <main className="relative flex min-h-screen w-full flex-row bg-ink text-fg selection:bg-accent selection:text-ink">
      <SiteNav page="grind" />
      <div className="relative min-w-0 flex-1 overflow-x-clip">
        <div aria-hidden className="bg-journal-dots pointer-events-none absolute inset-0 opacity-60 paper:hidden" />
        <div className="relative mx-auto max-w-6xl px-4 pb-24 pt-12 md:px-8 md:pt-16">
          <GrindHeader account={account} canSignIn={accountsOn()} />
          <GrindFrame>{children}</GrindFrame>
          <GrindFooter />
        </div>
      </div>
    </main>
  );
}
