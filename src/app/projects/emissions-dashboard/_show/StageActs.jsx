"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { fontVars } from "./fonts";
import { createPortal } from "react-dom";
import { AnimatePresence, m as motion, useMotionValueEvent, useScroll, useSpring, useTransform } from "framer-motion";
import { useReducedPref } from "./motionPref";
import { play } from "./sound";

// The Stage after the curtain. Each act is one pinned screen: its title (filling with stage light)
// and setlist beside a stage where the lights change from scene to scene, then (for finished acts)
// an intermission card whose numbers roll up once. One sheet shows a scene's Notes and the decision behind it.

const noop = () => () => {};
const snappy = { type: "spring", stiffness: 520, damping: 40, mass: 0.8 };
const srcSet = (src) => (src.endsWith("-1920.webp") ? [640, 1280, 1920].map((w) => `${src.replace("-1920.webp", `-${w}.webp`)} ${w}w`).join(", ") : undefined);

const statusOf = (act) => (act.status === "now" ? "Now playing" : act.status === "next" ? "Coming up" : "Played");

// An act's title fills with stage light once, as the act comes on (a CSS sweep, however you arrive).
function useLit(ref) {
  const [lit, setLit] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      setLit(true);
      io.disconnect();
    }, { rootMargin: "0px 0px -35% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  return lit;
}

// ---------- Act title (acts with no scenes yet, and reduced motion): a dim copy under a lit copy.
function ActTitle({ act }) {
  const ref = useRef(null);
  const reduced = useReducedPref();
  const lit = useLit(ref);
  return (
    <header ref={ref} className="mx-auto w-full max-w-5xl px-4 pb-16 pt-[18svh]">
      <p className={`gt-kicker ${act.status === "now" ? "gt-status-now" : ""}`}>{statusOf(act)}, {act.dates}</p>
      <h2 className="gt-display relative mt-4 text-[clamp(3rem,10vw,7rem)] font-semibold">
        <span className="gt-act-dim" aria-hidden>
          <span className="block text-[0.45em] tracking-[0.06em]">Act {act.number}</span>
          {act.title}
        </span>
        <span className="gt-act-lit" data-lit={lit || reduced ? "" : undefined}>
          <span className="block text-[0.45em] tracking-[0.06em]">Act {act.number}</span>
          {act.title}
        </span>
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

// ---------- A lighting change between scenes. Every scene owns a slot of the act's progress and a
// fixed place on the stage (centre, left, right). The lights go down on one scene, the followspot
// slides across, narrowing as it travels, and opens on the next. Only opacity and transform move.
const PLACES = [0, -1, 1]; // stage position per scene, as a multiple of --gt-stage-shift (0 on phones)
const placeOf = (i) => PLACES[i % PLACES.length];

function sceneKeys(i, n) {
  const step = 1 / n, a = i * step, d = (i + 1) * step;
  const first = i === 0, last = i === n - 1;
  const at = [0], o = [first ? 1 : 0], y = [first ? 0 : 10];
  if (!first) { at.push(a + 0.04 * step, a + 0.16 * step); o.push(0, 1); y.push(10, 0); }
  if (!last) { at.push(d - 0.16 * step, d - 0.04 * step); o.push(1, 0); y.push(0, 0); }
  at.push(1); o.push(last ? 1 : 0); y.push(0);
  // Rendered (but transparent) from a third of a scene early, so its first raster happens while
  // it's still dark rather than on the frame the lights come up (a ~30-60 ms GPU stall, measured).
  return { at, o, y, lo: first ? -1 : a - 0.33 * step, hi: last ? 2 : d - 0.04 * step };
}

function StageScene({ scene, i, n, progress, active, upNext, onOpen }) {
  const k = sceneKeys(i, n);
  // Decode the next scene's photos while the current one holds, so the lights come up on a picture
  // that's already drawn instead of stalling a frame to decode it.
  const el = useRef(null);
  useEffect(() => {
    if (!upNext) return;
    el.current?.querySelectorAll("img").forEach((img) => img.decode?.().catch(() => {}));
  }, [upNext]);
  const opacity = useTransform(progress, k.at, k.o);
  const y = useTransform(progress, k.at, k.y);
  const visibility = useTransform(progress, (v) => (v < k.lo || v > k.hi ? "hidden" : "visible"));
  return (
    <div className="gt-scene-wrap" style={{ "--place": placeOf(i) }}>
      <motion.article ref={el} className="gt-scene" style={{ y, opacity, visibility }} inert={!active}>
        <SceneBody scene={scene} active={active} onOpen={onOpen} />
      </motion.article>
    </div>
  );
}

// The followspot that works the scenes: a beam from above and a pool of light on the stage.
function StageSpot({ progress, n }) {
  const step = 1 / n;
  const at = [0], place = [placeOf(0)], o = [1], width = [1];
  for (let i = 0; i < n - 1; i++) {
    const d = (i + 1) * step, from = placeOf(i), to = placeOf(i + 1);
    at.push(d - 0.12 * step, d, d + 0.12 * step);
    place.push(from, (from + to) / 2, to);
    o.push(1, 0.45, 1);
    width.push(1, 0.55, 1);
  }
  at.push(1); place.push(placeOf(n - 1)); o.push(1); width.push(1);
  const placeMv = useTransform(progress, at, place);
  const opacity = useTransform(progress, at, o);
  const scaleX = useTransform(progress, at, width);
  return (
    <motion.div className="gt-stagespot" style={{ "--place": placeMv, opacity }} aria-hidden>
      <motion.div className="gt-stagespot-rig" style={{ scaleX }}>
        <span className="gt-stagespot-beam" />
        <span className="gt-stagespot-pool" />
      </motion.div>
    </motion.div>
  );
}

// ---------- One screen per act: the act's title and setlist on the left, the stage on the right.
// The screen pins while you scroll through its scenes (about half a screen each); any title in the
// setlist jumps straight to its scene.

function RunHead({ act, scenes, active, run, onJump }) {
  const reduced = useReducedPref();
  const lit = useLit(run);
  // Phones: the setlist is a row of chips; keep the current one in view.
  const list = useRef(null);
  useEffect(() => {
    const ol = list.current, li = ol?.children[active];
    if (li && ol.scrollWidth > ol.clientWidth) ol.scrollTo({ left: li.offsetLeft - 16, behavior: reduced ? "auto" : "smooth" });
  }, [active, reduced]);
  return (
    <header className="gt-run-head">
      <p className={`gt-kicker ${act.status === "now" ? "gt-status-now" : ""}`}>{statusOf(act)}, {act.dates}</p>
      <h2 className="gt-display gt-run-title relative font-semibold">
        <span className="gt-act-dim" aria-hidden>
          <span className="gt-run-num">Act {act.number}</span>
          {act.title}
        </span>
        <span className="gt-act-lit" data-lit={lit || reduced ? "" : undefined}>
          <span className="gt-run-num">Act {act.number}</span>
          {act.title}
        </span>
      </h2>
      <p className="gt-run-line">{act.line}</p>
      <ol ref={list} className="gt-setlist" aria-label={`Scenes in Act ${act.number}`}>
        {scenes.map((s, i) => (
          <li key={s.id}>
            <button type="button" className="gt-setlist-item" aria-current={i === active ? "step" : undefined} onClick={() => onJump(i)}>
              <span className="gt-setlist-n" aria-hidden>{String(i + 1).padStart(2, "0")}</span>
              <span className="gt-setlist-title">{s.title}</span>
            </button>
          </li>
        ))}
      </ol>
    </header>
  );
}

function SceneRun({ act, scenes, onOpen }) {
  const ref = useRef(null);
  const n = scenes.length;
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const progress = useSpring(scrollYProgress, { stiffness: 160, damping: 32, mass: 0.6, restDelta: 0.0005 });
  const [active, setActive] = useState(0);

  useMotionValueEvent(progress, "change", (v) => {
    const i = Math.min(n - 1, Math.max(0, Math.floor(v * n)));
    if (i !== active) {
      setActive(i);
      play("fly"); // the lamp shifting onto the next scene
    }
  });

  // Jump to a scene's mark in one go; the spring on progress carries the lights across.
  const onJump = (i) => {
    const mark = document.getElementById(`scene-${scenes[i].id}`);
    if (mark) scrollTo({ top: mark.getBoundingClientRect().top + scrollY, behavior: "instant" });
  };

  // A deep link to a scene: the browser jumps before the page above has settled (fonts, the
  // Lobby), so aim again once it has.
  useEffect(() => {
    const i = scenes.findIndex((s) => location.hash === `#scene-${s.id}`);
    if (i < 0) return;
    let raf = 0;
    document.fonts.ready.then(() => (raf = requestAnimationFrame(() => onJump(i))));
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, []);

  return (
    <div ref={ref} className="gt-run relative" data-scenes="" style={{ height: `calc(${n} * 55svh + 100svh)` }}>
      {/* deep-link targets: one per scene, at the scroll position where it holds the stage */}
      {scenes.map((s, i) => (
        <span key={s.id} id={`scene-${s.id}`} className="absolute left-0" style={{ top: `calc(${(i + 0.5) / n} * (100% - 100svh))` }} aria-hidden />
      ))}
      <div className="gt-run-pin sticky top-0 h-svh overflow-hidden">
        <RunHead act={act} scenes={scenes} active={active} run={ref} onJump={onJump} />
        <div className="gt-run-stage">
          <StageSpot progress={progress} n={n} />
          {scenes.map((s, i) => (
            <StageScene key={s.id} scene={s} i={i} n={n} progress={progress} active={active === i} upNext={active === i - 1} onOpen={onOpen} />
          ))}
        </div>
      </div>
    </div>
  );
}

// Reduced motion: the act title, then its scenes as a plain list.
function SceneList({ scenes, onOpen }) {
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

function Act({ act, scenes, onOpen }) {
  const reduced = useReducedPref();
  if (scenes.length && !reduced) return <SceneRun act={act} scenes={scenes} onOpen={onOpen} />;
  return (
    <>
      <ActTitle act={act} />
      {scenes.length > 0 && <SceneList scenes={scenes} onOpen={onOpen} />}
    </>
  );
}

// ---------- Intermission: real numbers, rolling up once like a mechanical counter.
function Odometer({ value, run }) {
  if (typeof value !== "number") return <span>{value}</span>;
  const digits = String(value).split("");
  return (
    <span className="gt-odo">
      <span className="sr-only">{value}</span>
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
    <div className={`gt ${fontVars}`}>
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
            <Act act={act} scenes={scenesByAct[act.id] ?? []} onOpen={onOpen} />
          </section>
          {act.status === "done" && act.intermission && <Intermission act={act} />}
        </div>
      ))}
      <SceneSheet scene={open} onClose={onClose} total={decisionsTotal} />
    </>
  );
}
