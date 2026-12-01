"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, m as motion } from "framer-motion";
import { useReducedPref } from "./motionPref";
import { play } from "./sound";

// Decisions: one call at a time in the spotlight, and a cue strip of every number under it, grouped
// by act. Hover a number to preview its call, click (or arrow keys) to bring it on; the light dips
// and comes back up on the new one. The open decision lives in the hash (#decision-api-pivot), so
// deep links and the Back button work. The whole room is one screen however many decisions there are.

const subHash = (cb) => {
  addEventListener("hashchange", cb);
  return () => removeEventListener("hashchange", cb);
};
const AREA = { tech: "Tech call", product: "Product call", client: "Client call", team: "Team call", money: "Budget call", handoff: "Handoff call" };
const enter = { duration: 0.42, ease: [0.22, 1, 0.36, 1] };
const leave = { duration: 0.14, ease: [0.55, 0, 1, 0.45] };

export default function Decisions({ decisions, groups }) {
  const ids = decisions.map((d) => d.id);
  const reduced = useReducedPref();
  const hash = useSyncExternalStore(subHash, () => location.hash, () => "");
  const [active, setActive] = useState(ids[0]);
  const [seenHash, setSeenHash] = useState("");
  const [peek, setPeek] = useState(null);
  const box = useRef(null);
  const strip = useRef(null);
  const tabs = useRef({});

  // A new #decision-… hash (a deep link, a link from elsewhere) brings that call on.
  const fromHash = hash.startsWith("#decision-") ? hash.slice(10) : null;
  if (hash !== seenHash) {
    setSeenHash(hash);
    if (fromHash && ids.includes(fromHash)) setActive(fromHash);
  }
  // ...and frames the whole room (it's one screen tall), not just the number the browser jumped to.
  useEffect(() => {
    if (!fromHash || !ids.includes(fromHash) || !box.current) return;
    // On a screen too short for all of it, keep the strip above the room nav instead.
    const raf = requestAnimationFrame(() => {
      const room = box.current.closest("section") ?? box.current;
      const r = room.getBoundingClientRect(), strip = box.current.getBoundingClientRect();
      const top = r.height > innerHeight + 1 ? strip.bottom - (innerHeight - 88) : r.top;
      scrollTo({ top: top + scrollY, behavior: "instant" });
    });
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the hash names a new decision
  }, [fromHash]);

  // Phones: the strip scrolls sideways; keep the current number in view.
  useEffect(() => {
    const el = tabs.current[active], row = strip.current;
    if (el && row && row.scrollWidth > row.clientWidth) row.scrollTo({ left: el.offsetLeft - row.clientWidth / 2, behavior: reduced ? "auto" : "smooth" });
  }, [active, reduced]);

  const i = ids.indexOf(active);
  const d = decisions[i];
  const select = (id, focus = false) => {
    if (id === active) return;
    history.replaceState(history.state, "", `#decision-${id}`);
    setSeenHash(`#decision-${id}`);
    setActive(id);
    play("tick");
    if (focus) tabs.current[id]?.focus();
  };
  const step = (by) => select(ids[(i + by + ids.length) % ids.length]);
  const onKey = (e, at) => {
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: ids.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    select(ids[(to + ids.length) % ids.length], true);
  };
  const previewed = peek && peek !== active ? decisions.find((x) => x.id === peek) : null;

  return (
    <div ref={box} className="gt-cues">
      <div className="gt-cue-stage">
        <span key={reduced ? "still" : active} className="gt-cue-spot" aria-hidden="true" />
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={d.id}
            id="gt-decision-panel"
            role="tabpanel"
            aria-labelledby={`decision-${d.id}`}
            className="gt-cue"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0, transition: enter }}
            exit={{ opacity: 0, transition: leave }}
          >
            <span className="gt-cue-n" aria-hidden="true">{String(d.number).padStart(2, "0")}</span>
            <div className="gt-cue-text">
              <p className="gt-kicker">{AREA[d.area]}, {d.when}</p>
              <h3 className="gt-cue-call">{d.call}</h3>
              <p className="gt-cue-why">{d.why}</p>
              {d.quote && <p className="gt-cue-quote">&ldquo;{d.quote}&rdquo;</p>}
              {d.booth && <a href={`#booth-${d.booth}`} className="gt-cue-link">See how it&apos;s built</a>}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="gt-cue-bar">
        <div className="gt-cue-steps">
          <button type="button" className="gt-cue-step" onClick={() => step(-1)} aria-label="Previous decision">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
          </button>
          <p className="gt-cue-count" aria-live="polite">
            <span className="gt-cue-count-n">{d.number}</span> of {decisions.length}
          </p>
          <button type="button" className="gt-cue-step" onClick={() => step(1)} aria-label="Next decision">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
          </button>
          <p className="gt-cue-peek" aria-hidden="true">{previewed ? previewed.call : ""}</p>
        </div>

        <div ref={strip} role="tablist" aria-label="Every decision, by act" className="gt-cue-strip" onPointerLeave={() => setPeek(null)}>
          {groups.map((g) => (
            <div key={g.act} className="gt-cue-group">
              <span className="gt-cue-act" aria-hidden="true">Act {g.act}</span>
              <div className="gt-cue-ticks">
                {g.ids.map((id) => {
                  const x = decisions[ids.indexOf(id)];
                  return (
                    <button
                      key={id}
                      ref={(el) => (tabs.current[id] = el)}
                      id={`decision-${id}`}
                      type="button"
                      role="tab"
                      aria-selected={id === active}
                      aria-controls="gt-decision-panel"
                      aria-label={`Decision ${x.number}: ${x.call}`}
                      tabIndex={id === active ? 0 : -1}
                      className="gt-cue-tick"
                      onClick={() => select(id)}
                      onKeyDown={(e) => onKey(e, ids.indexOf(id))}
                      onPointerEnter={() => setPeek(id)}
                      onFocus={() => setPeek(id)}
                      onBlur={() => setPeek(null)}
                    >
                      {x.number}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
