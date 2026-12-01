"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, m as motion, useMotionValueEvent, useScroll, useSpring, useTransform } from "framer-motion";
import { useReducedPref } from "./motionPref";
import { play } from "./sound";

// The Stage after the curtain. For each act: a title that fills with stage light as you scroll,
// then a pinned stage where scenes fly in on cables one at a time, then (for finished acts) an
// intermission card whose numbers roll up once. One sheet shows a scene's Notes and the decision behind it.

const noop = () => () => {};
const snappy = { type: "spring", stiffness: 520, damping: 40, mass: 0.8 };
const srcSet = (src) => (src.endsWith("-1920.webp") ? [640, 1280, 1920].map((w) => `${src.replace("-1920.webp", `-${w}.webp`)} ${w}w`).join(", ") : undefined);

// ---------- Act title: a dim copy, with a lit copy revealed left to right by scroll.
function ActTitle({ act }) {
  const ref = useRef(null);
  const reduced = useReducedPref();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.85", "end 0.35"] });
  const clipPath = useTransform(scrollYProgress, [0, 1], ["inset(0 100% 0 0)", "inset(0 0% 0 0)"]);
  const status = act.status === "now" ? "Now playing" : act.status === "next" ? "Coming up" : "Played";
  return (
    <header ref={ref} className="mx-auto w-full max-w-5xl px-4 pb-16 pt-[18svh]">
      <p className={`gt-kicker ${act.status === "now" ? "gt-status-now" : ""}`}>{status}, {act.dates}</p>
      <h2 className="gt-display relative mt-4 text-[clamp(3rem,10vw,7rem)] font-semibold">
        <span className="gt-act-dim">
          <span className="block text-[0.45em] tracking-[0.06em]">Act {act.number}</span>
          {act.title}
        </span>
        <motion.span className="gt-act-lit" style={reduced ? undefined : { clipPath }} aria-hidden>
          <span className="block text-[0.45em] tracking-[0.06em]">Act {act.number}</span>
          {act.title}
        </motion.span>
      </h2>
      <p className="mt-6 max-w-xl text-lg text-[var(--gt-text)]/80">{act.line}</p>
    </header>
  );
}

// ---------- Media inside a scene: one main frame, thumbnails to switch.
function SceneMedia({ media, active }) {
  const [idx, setIdx] = useState(0);
  const video = useRef(null);
  const item = media[idx];

  // Clips only load and play while their scene is the one on stage.
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (active && !navigator.webdriver) v.play().catch(() => {});
    else v.pause();
  }, [active, idx]);

  return (
    <div className="gt-media">
      <div className={`gt-media-main ${item.fit === "contain" ? "gt-media-contain" : ""}`}>
        {item.kind === "video" ? (
          <video
            ref={video}
            key={item.loop}
            src={active ? item.loop : undefined}
            poster={item.poster}
            muted
            loop
            playsInline
            preload="none"
            aria-label={item.caption}
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={item.src} src={item.src} srcSet={srcSet(item.src)} sizes="(min-width: 768px) 560px, 92vw" alt={item.alt} loading="lazy" decoding="async" />
        )}
      </div>
      {media.length > 1 && (
        <div className="gt-thumbs" role="group" aria-label="More photos and clips">
          {media.map((m, i) => (
            <button key={i} type="button" aria-pressed={i === idx} aria-label={m.alt || m.caption} onClick={() => setIdx(i)} className="gt-thumb">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m.kind === "video" ? m.poster : m.src.replace("-1920.webp", "-640.webp")} alt="" loading="lazy" decoding="async" />
              {m.kind === "video" && <span className="gt-thumb-play" aria-hidden />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function SceneBody({ scene, active, onOpen }) {
  return (
    <div className={`gt-panel ${scene.media ? "gt-panel-media" : ""}`}>
      {scene.media && <SceneMedia media={scene.media} active={active} />}
      <div className="gt-panel-text">
        <p className="gt-kicker">{scene.when}</p>
        <h3 className="mt-3 text-[clamp(1.5rem,2.6vw,2rem)] font-medium leading-tight">{scene.title}</h3>
        <p className="mt-3 leading-relaxed text-[var(--gt-text)]/80">{scene.line}</p>
        {(scene.more || scene.decision) && (
          <div className="mt-4 flex flex-wrap items-center gap-x-4">
            <button type="button" className="gt-more" onClick={(e) => onOpen(scene, e.currentTarget)}>
              {scene.more ? "Notes" : "The decision"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------- A scene flown in on cables. Each scene owns a slot of the act's progress: it drops
// in from the flies, holds, then lifts a little and fades while the next piece is already
// dropping, so the stage is never empty and the two pieces never cross mid-air.
function keyframes(i, n) {
  const up = "-118svh";
  const step = 1 / n, a = i * step, d = (i + 1) * step;
  const inStart = Math.max(0.0001, a - 0.14 * step), inEnd = a + 0.1 * step;
  const outStart = d - 0.18 * step, outEnd = Math.min(0.9999, d - 0.02 * step);
  const first = i === 0, last = i === n - 1;
  const hold = { y: "0svh", o: 1 }, gone = { y: "-14svh", o: 0 }, high = { y: up, o: 1 };
  let at, f;
  if (first && last) { at = [0, 1]; f = [hold, hold]; }
  else if (first) { at = [0, outStart, outEnd, 1]; f = [hold, hold, gone, gone]; }
  else if (last) { at = [0, inStart, inEnd, 1]; f = [high, high, hold, hold]; }
  else { at = [0, inStart, inEnd, outStart, outEnd, 1]; f = [high, high, hold, hold, gone, gone]; }
  const r = f.map((k) => (k === high ? -1.5 : 0));
  return { at, y: f.map((k) => k.y), o: f.map((k) => k.o), r, lo: first ? -1 : inStart, hi: last ? 2 : outEnd };
}

function FlownScene({ scene, i, n, progress, active, onOpen }) {
  const k = keyframes(i, n);
  const y = useTransform(progress, k.at, k.y);
  const opacity = useTransform(progress, k.at, k.o);
  const rotate = useTransform(progress, k.at, k.r);
  const visibility = useTransform(progress, (v) => (v < k.lo || v > k.hi ? "hidden" : "visible"));
  return (
    <div className="gt-flown-wrap">
      <motion.article className="gt-flown" style={{ y, rotate, opacity, visibility }} inert={!active}>
        <span className="gt-cable gt-cable-l" aria-hidden />
        <span className="gt-cable gt-cable-r" aria-hidden />
        <SceneBody scene={scene} active={active} onOpen={onOpen} />
      </motion.article>
    </div>
  );
}

function SceneRun({ act, scenes, onOpen }) {
  const ref = useRef(null);
  const reduced = useReducedPref();
  const n = scenes.length;
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const progress = useSpring(scrollYProgress, { stiffness: 160, damping: 32, mass: 0.6, restDelta: 0.0005 });
  const [active, setActive] = useState(0);

  useMotionValueEvent(progress, "change", (v) => {
    const i = Math.min(n - 1, Math.max(0, Math.floor(v * n)));
    if (i !== active) {
      setActive(i);
      play("fly");
    }
  });

  if (!n) return null;
  if (reduced) {
    return (
      <ol className="mx-auto flex w-full max-w-5xl flex-col gap-12 px-4 pb-24">
        {scenes.map((s) => (
          <li key={s.id} id={`scene-${s.id}`}>
            <SceneBody scene={s} active={false} onOpen={onOpen} />
          </li>
        ))}
      </ol>
    );
  }
  return (
    <div ref={ref} className="relative" style={{ height: `calc(${n} * 90svh + 100svh)` }} aria-label={`Act ${act.number} scenes`}>
      {/* deep-link targets: one per scene, at the scroll position where it holds centre stage */}
      {scenes.map((s, i) => (
        <span key={s.id} id={`scene-${s.id}`} className="absolute left-0" style={{ top: `calc(${(i + 0.5) / n} * (100% - 100svh))` }} aria-hidden />
      ))}
      <div className="sticky top-0 h-svh overflow-hidden">
        {scenes.map((s, i) => (
          <FlownScene key={s.id} scene={s} i={i} n={n} progress={progress} active={active === i} onOpen={onOpen} />
        ))}
        <p className="gt-kicker gt-scene-count" aria-live="polite">Scene {active + 1} of {n}</p>
      </div>
    </div>
  );
}

// ---------- Intermission: real numbers, rolling up once like a mechanical counter.
function Odometer({ value, run }) {
  if (typeof value !== "number") return <span>{value}</span>;
  const digits = String(value).split("");
  return (
    <span className="gt-odo" aria-label={String(value)}>
      {digits.map((d, i) => (
        <span key={i} className="gt-odo-col" aria-hidden>
          <span className="gt-odo-reel" style={{ translate: `0 ${run ? -Number(d) * 10 : 0}%`, transitionDelay: `${(digits.length - 1 - i) * 90}ms` }}>
            {"0123456789".split("").map((x) => <span key={x}>{x}</span>)}
          </span>
        </span>
      ))}
    </span>
  );
}

function Intermission({ act }) {
  const ref = useRef(null);
  const reduced = useReducedPref();
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        setSeen(true);
        io.disconnect();
      }
    }, { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <section ref={ref} id={`intermission-${act.id}`} data-light="house" className="flex min-h-svh items-center px-4 py-32">
      <div className="mx-auto w-full max-w-5xl">
        <p className="gt-kicker">Intermission</p>
        <h2 className="gt-display mt-4 text-[clamp(2.5rem,7vw,5rem)] font-semibold">End of Act {act.number}</h2>
        <dl className="mt-16 grid gap-x-16 gap-y-12 sm:grid-cols-2">
          {act.intermission.map((st, i) => (
            <div key={i} className="flex flex-col-reverse">
              <dt className="mt-2 text-lg">
                {st.label}
                {st.note && <span className="gt-small mt-1 block">{st.note}</span>}
              </dt>
              <dd className="gt-display text-[clamp(3.5rem,9vw,6rem)] font-semibold tabular-nums">
                <Odometer value={st.value} run={seen || reduced} />
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

// ---------- Notes: one sheet for the whole Stage (side on desktop, bottom on phones). It holds the
// scene's notes and, read in place, the decision behind it. Nothing here sends you elsewhere.
function SceneSheet({ scene, onClose, total }) {
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const panel = useRef(null);
  useEffect(() => {
    if (!scene) return;
    panel.current?.focus();
    const key = (e) => e.key === "Escape" && onClose();
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [scene, onClose]);
  if (!mounted) return null;
  return createPortal(
    <div className="gt">
      <AnimatePresence>
        {scene && (
          <>
            <motion.div key="scrim" className="gt-scrim" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.15 } }} />
            <motion.aside
              key="sheet"
              ref={panel}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-labelledby="gt-sheet-title"
              className="gt-sheet"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0, transition: snappy }}
              exit={{ opacity: 0, y: 16, transition: { duration: 0.16, ease: [0.55, 0, 1, 0.45] } }}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="gt-kicker">{scene.more ? "Notes" : "The decision"}, {scene.when}</p>
                  <h2 id="gt-sheet-title" className="mt-3 text-2xl font-medium leading-tight">{scene.title}</h2>
                </div>
                <button type="button" className="gt-close" onClick={onClose} aria-label="Close">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
                </button>
              </div>
              {scene.more && <p className="mt-6 leading-relaxed text-[var(--gt-text)]/85">{scene.more.body}</p>}
              {scene.more?.quotes?.map((q, i) => (
                <blockquote key={i} className="mt-6 border-l border-[var(--gt-line)] pl-4 italic text-[var(--gt-muted)]">&ldquo;{q.text}&rdquo; <span className="not-italic">({q.who})</span></blockquote>
              ))}
              {scene.decision && (
                <div className={scene.more ? "mt-8 border-t border-[var(--gt-line)] pt-6" : "mt-6"}>
                  <p className="gt-small">Decision {scene.decision.number} of {total}</p>
                  <h3 className="mt-2 text-lg font-medium leading-snug">{scene.decision.call}</h3>
                  <p className="mt-2 leading-relaxed text-[var(--gt-text)]/80">{scene.decision.why}</p>
                  {scene.decision.quote && <p className="mt-2 italic text-[var(--gt-muted)]">&ldquo;{scene.decision.quote}&rdquo;</p>}
                </div>
              )}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>,
    document.body,
  );
}

export default function StageActs({ acts, scenesByAct, decisionsTotal }) {
  const [open, setOpen] = useState(null);
  const opener = useRef(null);
  const onOpen = (scene, el) => {
    opener.current = el;
    setOpen(scene);
  };
  const onClose = () => {
    setOpen(null);
    opener.current?.focus?.();
  };
  return (
    <>
      {acts.map((act) => (
        <div key={act.id}>
          <section id={`act-${act.id}`} data-light={act.light}>
            <ActTitle act={act} />
            <SceneRun act={act} scenes={scenesByAct[act.id] ?? []} onOpen={onOpen} />
          </section>
          {act.status === "done" && act.intermission && <Intermission act={act} />}
        </div>
      ))}
      <SceneSheet scene={open} onClose={onClose} total={decisionsTotal} />
    </>
  );
}
