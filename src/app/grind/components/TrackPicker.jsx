"use client";
import { useEffect, useRef, useState } from "react";
import { m as motion } from "framer-motion";
import { BOARD_TRACKS } from "@/lib/grind/fields";

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

/**
 * "What are you looking for?" Shown once, the first time someone signed in opens the board, and again
 * from the account menu. Save turns their board into "For you"; Not now leaves it on All.
 * first: true the first time (offers "Not now"), false when reopened (offers "Cancel").
 */
export function TrackPicker({ picked: start = [], first, onSave, onDismiss }) {
  const [picked, setPicked] = useState(start);
  const [busy, setBusy] = useState(null); // "save" | "skip"
  const heading = useRef(null);
  useEffect(() => { if (!first) heading.current?.focus({ preventScroll: false }); }, [first]);

  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const run = async (kind, tracks) => {
    setBusy(kind);
    const ok = await (kind === "save" ? onSave(tracks) : onDismiss());
    if (!ok) setBusy(null);
  };

  return (
    <motion.section aria-labelledby="pick-tracks" data-track-picker
      initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.24, ease: "easeOut" } }}
      className="mb-8 rounded-[10px] border border-accent/40 bg-panel p-4 md:p-6 paper:rounded-[4px] paper:border-line-strong">
      <h2 id="pick-tracks" ref={heading} tabIndex={-1} className="text-lg font-semibold tracking-[-0.01em] text-fg outline-none">
        What are you looking for?
      </h2>
      <p className="mt-2 max-w-[60ch] text-sm leading-relaxed text-muted">
        Pick your tracks and your board opens on them, under <span className="text-fg">For you</span>. Everything else
        stays one click away in <span className="text-fg">All</span>. Change it any time from your account menu.
      </p>
      <div role="group" aria-label="Tracks" className="mt-4 flex flex-wrap gap-2">
        {BOARD_TRACKS.map((t) => {
          const on = picked.includes(t.id);
          return (
            <button key={t.id} type="button" aria-pressed={on} onClick={() => toggle(t.id)}
              className={`flex h-10 items-center gap-2 rounded-full border px-4 text-sm transition-[color,background-color,border-color,transform] duration-150 active:scale-[0.97] ${focusRing} ${on ? "border-accent/60 bg-accent/10 text-accent" : "border-line bg-ink text-fg/80 hover:border-line-strong hover:text-fg"}`}>
              <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"
                className={`transition-[opacity,transform] duration-150 ${on ? "opacity-100" : "scale-75 opacity-0"}`}>
                <path d="M5 12l5 5 9-10" />
              </svg>
              {t.label}
            </button>
          );
        })}
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button type="button" disabled={!picked.length || !!busy} onClick={() => run("save", picked)}
          className={`h-10 rounded-lg bg-accent px-4 text-sm font-medium text-ink transition-[filter,transform,opacity] duration-150 hover:brightness-110 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}>
          {busy === "save" ? "Saving…" : picked.length ? `Show me ${picked.length === 1 ? "this track" : `these ${picked.length}`}` : "Pick at least one"}
        </button>
        <button type="button" disabled={!!busy} onClick={() => run("skip")}
          className={`h-10 rounded-lg px-3 text-sm text-muted transition-[color] duration-150 hover:text-fg disabled:opacity-50 ${focusRing}`}>
          {first ? (busy === "skip" ? "Saving…" : "Not now") : "Cancel"}
        </button>
      </div>
    </motion.section>
  );
}
