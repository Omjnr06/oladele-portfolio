import { LiveDot } from "./LiveDot";

/**
 * The landing page's moving picture: the newest real software postings drifting up through a slice of
 * the board, like a camera panning down it. CSS only (one transform animation on a doubled list, so it
 * loops without a seam); still under reduced motion; paused on hover. Decorative: the same facts are
 * in the page's text and one click away on the board.
 * fill: flat (no tilt) and as tall as its box, for the project card.
 * compact: flat and short, for the case study's top corner.
 */
export function BoardReel({ rows, fill = false, compact = false, className = "rise-in rise-in-2" }) {
  if (!rows.length) return null;
  return (
    <div aria-hidden data-no-rule className={`board-reel relative ${fill ? "board-reel-flat h-full" : compact ? "board-reel-flat" : ""} ${className}`}>
      <div className={`board-reel-frame overflow-hidden ${fill ? "flex h-full flex-col" : ""} rounded-[16px] border border-line bg-panel shadow-[0_1px_2px_rgb(0_0_0/.25),0_24px_64px_-24px_rgb(0_0_0/.5)]
        paper:rounded-[4px] paper:border-2 paper:border-[color-mix(in_srgb,var(--color-fg)_55%,transparent)] paper:bg-[#fffdf8] paper:shadow-[3px_3px_0_color-mix(in_srgb,var(--color-fg)_45%,transparent)]`}>
        <div className="flex h-11 shrink-0 items-center justify-between border-b border-line px-4 font-mono text-[11px] uppercase tracking-[0.1em] text-muted">
          <span>software · newest first</span>
          <span className="flex items-center gap-2 text-accent"><LiveDot live />live</span>
        </div>
        <div className={`board-reel-window relative overflow-hidden ${fill ? "min-h-0 flex-1" : compact ? "h-[13rem]" : "h-[20rem] lg:h-[26rem]"}`}>
          <ul className="board-reel-track">
            {[0, 1].map((copy) =>
              rows.map((r) => (
                <li key={`${copy}-${r.id}`} className="grid h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-line/70 px-4">
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] font-medium text-fg">{r.company}</span>
                    <span className="block truncate text-sm text-muted">{r.title}</span>
                  </span>
                  <span className="flex flex-col items-end gap-1 font-mono text-[11px]">
                    <span className="max-w-[10rem] truncate text-muted">{r.where}</span>
                    {r.age && <span className="text-accent">{r.age}</span>}
                  </span>
                </li>
              )),
            )}
          </ul>
          {!fill && !compact && <div className="pointer-events-none absolute inset-x-0 top-1/2 h-16 -translate-y-1/2 border-y border-accent/25 bg-accent/[0.04]" />}
        </div>
      </div>
    </div>
  );
}
