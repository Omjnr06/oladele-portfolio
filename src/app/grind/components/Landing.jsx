import Link from "next/link";
import { NAME, PITCH, TAGLINE } from "@/lib/grind/brand";
import { LiveDot } from "./LiveDot";
import { BoardReel } from "./BoardReel";
import { GrindFooter } from "./GrindFooter";
import { TrackLink } from "./TrackLink";
import { OnePlace } from "./OnePlace";
import { CountUp } from "./CountUp";
import { STEP_ART } from "./StepArt";

const BOARD = "/grind/board";
const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

const STEPS = [
  ["Find roles early", "New internship and new-grad roles every 15 minutes, newest first. Filter by track, city and term, and share any view as a link."],
  ["Mark applied", "One click logs it, with the company, role, link and date already filled in."],
  ["See where everything stands", "Move each application from applied to interviewing to offer, keep its history, and export it any time."],
];

const SIGN_UP = {
  beta: "Join the beta",
  open: "Create free account",
};

/**
 * /grind for someone who isn't signed in: what this is in one line, the live board moving underneath,
 * and two ways in. Server-rendered and readable before any JavaScript; the entrance is CSS only.
 */
export function Landing({ mode, total, updated, live, reel, deleted }) {
  const signUp = SIGN_UP[mode];
  return (
    <div className="relative mx-auto max-w-6xl px-4 pb-24 pt-12 md:px-8 md:pt-16">
      <div className="mb-16 flex min-h-10 items-center justify-between gap-4 md:mb-24">
        <p data-rule-text className="flex items-center gap-3 text-lg font-semibold tracking-[-0.02em]">
          {NAME}
          {mode === "beta" && <span className="rounded-full border border-line px-2 py-0.5 font-mono text-[11px] font-normal uppercase tracking-[0.1em] text-muted">beta</span>}
        </p>
        {signUp && (
          <Link href={`/grind/login?next=${encodeURIComponent(BOARD)}`}
            className={`flex h-10 items-center rounded-lg border border-line px-4 text-sm text-fg/85 transition-[border-color,color,transform] duration-150 hover:border-line-strong hover:text-fg active:scale-[0.97] ${focusRing}`}>
            Sign in
          </Link>
        )}
      </div>

      {deleted && (
        <p role="status" className="mb-12 max-w-[62ch] rounded-[10px] border border-line bg-panel px-4 py-3 text-sm text-fg/85 paper:rounded-[4px]">
          Your {NAME} account and everything in it has been deleted.
        </p>
      )}

      <section className="grid items-center gap-12 paper:items-start lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] lg:gap-16">
        <div>
          <p className="rise-in text-lg font-medium tracking-[-0.01em] text-fg/70 sm:text-xl">{PITCH}</p>
          {/* aria-label: the animated words are split into letters, which some browsers read with gaps */}
          <h1 aria-label={TAGLINE} className="rise-in rise-in-1 mt-5 max-w-[18ch] text-[clamp(2.5rem,6vw,4.25rem)] font-semibold leading-[1.04] tracking-[-0.04em]">
            {TAGLINE.split(/\b(one place)\b/).map((part, i) => (i % 2 ? <OnePlace key={i}>{part}</OnePlace> : part))}
          </h1>
          <p className="rise-in rise-in-2 mt-6 max-w-[54ch] text-lg leading-relaxed text-fg/70">
            New internship and new-grad roles every 15 minutes, and every application you send with where it stands, side by
            side. No spreadsheet to keep up.
          </p>
          <div className="rise-in rise-in-2 mt-10 flex flex-wrap items-start gap-3">
            <TrackLink event="landing_browse" href={BOARD}
              className={`flex h-12 items-center rounded-lg bg-accent px-5 text-[15px] font-medium text-ink transition-[filter,transform] duration-150 hover:brightness-110 active:scale-[0.97] ${focusRing}
                paper:rounded-none paper:border-2 paper:border-[color-mix(in_srgb,var(--color-fg)_70%,transparent)] paper:shadow-[2px_2px_0_color-mix(in_srgb,var(--color-fg)_70%,transparent)] paper:hover:-translate-y-px`}>
              {/* one span: the button is flex, which would drop the spaces around the number */}
              <span>Browse {total ? <><CountUp value={total} />{" "}</> : ""}open roles</span>
            </TrackLink>
            {signUp && (
              <TrackLink event="landing_join" href={`/grind/login?next=${encodeURIComponent(BOARD)}`}
                className={`flex h-12 items-center rounded-lg border border-line-strong px-5 text-[15px] font-medium text-fg/90 transition-[border-color,background-color,transform] duration-150 hover:border-accent/60 hover:bg-bright/[0.05] active:scale-[0.97] ${focusRing}
                  paper:rounded-none paper:border-2 paper:border-dashed paper:hover:border-solid paper:hover:-translate-y-px`}>
                {signUp}
              </TrackLink>
            )}
          </div>
          <p className="rise-in rise-in-2 mt-6 flex items-center gap-2 font-mono text-xs text-muted">
            <LiveDot live={live} />updated {updated ? `${updated} ago` : "recently"}
          </p>
        </div>

        <BoardReel rows={reel} />
      </section>

      <section aria-labelledby="how" className="mt-24 md:mt-32">
        <h2 id="how" className="mb-8 text-2xl font-semibold tracking-[-0.02em]">How it works</h2>
        {/* Paper: index cards, the red line under the title row and a plain body (no rule through the text). */}
        <ol className="grid gap-4 md:grid-cols-3 md:gap-6">
          {STEPS.map(([title, body], i) => {
            const Art = STEP_ART[i];
            return (
            <li key={title} data-no-rule className="step-card paper-card paper-index min-w-0 rounded-[16px] border border-line bg-panel paper:rounded-[4px]">
              <div className="flex h-14 items-center gap-3 border-b border-line px-6 paper:border-transparent">
                <span className="font-mono text-xs text-accent">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="text-lg font-semibold tracking-[-0.01em]">{title}</h3>
                <Art />
              </div>
              <p className="px-6 pb-6 pt-4 text-[15px] leading-relaxed text-fg/70">{body}</p>
            </li>
            );
          })}
        </ol>
      </section>

      <GrindFooter />
    </div>
  );
}
