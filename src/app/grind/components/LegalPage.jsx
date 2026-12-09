import Link from "next/link";
import SiteNav from "../../components/SiteNav";
import { NAME } from "@/lib/grind/brand";

export const CONTACT = "grind@magbadelojr.com";
export const UPDATED = "December 9, 2026";

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

/** Shared frame for /grind/privacy and /grind/terms: the site nav, a reading-width column, plain type. */
export function LegalPage({ title, children, other }) {
  return (
    <main className="relative flex min-h-screen w-full flex-row bg-ink text-fg selection:bg-accent selection:text-ink">
      <SiteNav page="grind" />
      <div className="paper-page relative min-w-0 flex-1 overflow-x-clip">
        <div aria-hidden className="bg-journal-dots pointer-events-none absolute inset-0 opacity-60 paper:hidden" />
        <article className="relative mx-auto max-w-[44rem] px-4 pb-24 pt-12 md:px-8 md:pt-16">
          <Link href="/grind" className={`mb-8 inline-flex h-10 items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-muted transition-[color] duration-150 hover:text-accent ${focusRing}`}>
            <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
            Back to {NAME}
          </Link>
          <h1 className="text-[clamp(2.25rem,5vw,3.25rem)] font-semibold leading-[1.05] tracking-[-0.035em]">{title}</h1>
          <p className="mt-4 font-mono text-xs text-muted">Last updated {UPDATED}</p>
          <div className="legal mt-10 grid gap-8 text-[15px] leading-relaxed text-fg/85 [&_a]:text-accent [&_a:hover]:underline [&_h2]:mb-3 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:tracking-[-0.01em] [&_h2]:text-fg [&_li]:mt-2 [&_ul]:list-disc [&_ul]:pl-5 [&_p+p]:mt-3">
            {children}
          </div>
          <p className="mt-12 border-t border-line pt-4 text-sm text-muted">
            Questions? Email <a href={`mailto:${CONTACT}`} className="text-accent hover:underline">{CONTACT}</a>. See also the <Link href={other.href} className="text-accent hover:underline">{other.label}</Link>.
          </p>
        </article>
      </div>
    </main>
  );
}
