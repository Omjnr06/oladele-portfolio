"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { m as motion, useMotionValueEvent, useScroll, useSpring, useTransform } from "framer-motion";
import { Dust, Ticket } from "./Extras";
import DepthHouse from "./DepthHouse";
import { play } from "./sound";

const REDUCE = "(prefers-reduced-motion: reduce)";
const subscribeMotion = (cb) => {
  const mq = matchMedia(REDUCE);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

// Lobby -> doors open -> house lights down -> curtain rises -> followspot strikes -> the quote
// -> camera pushes into the arch through the house in depth (DepthHouse; three flat plates if
// WebGL isn't there). One sticky viewport, scrubbed by
// scroll through a spring (the camera has weight). Transform + opacity only.

// 1920 is the ceiling: 2880 px plates made the GPU stall uploading them (measured), and the
// extra detail only showed during the dark push-in.
const WIDTHS = [1280, 1920];
const img = (name) => ({
  srcSet: WIDTHS.map((w) => `/assets/theatre/${name}-${w}.webp ${w}w`).join(", "),
  sizes: "max(100vw, 150vh)",
  src: `/assets/theatre/${name}-1920.webp`,
});

const CURTAIN_STRIPS = 16;
const SIGN_POWERUP_MS = 2200;

function Bulbs() {
  return ["top", "bottom"].flatMap((side) => ["a", "b"].map((k) => <span key={side + k} className={`gt-bulbs gt-bulbs-x gt-bulbs-${side} gt-bulbs-${k}`} />))
    .concat(["left", "right"].flatMap((side) => ["a", "b"].map((k) => <span key={side + k} className={`gt-bulbs gt-bulbs-y gt-bulbs-${side} gt-bulbs-${k}`} />)));
}

function Marquee({ title, nowPlaying }) {
  const words = title.split(" ");
  return (
    <div className="gt-marquee text-center">
      <Bulbs />
      <p className="gt-kicker gt-sign-on" style={{ color: "var(--gt-bulb)", "--d": "0.15s" }}>Now playing</p>
      <h1 className="gt-display gt-sign-title mt-3 text-[clamp(1.75rem,min(6vw,8.5svh),4.5rem)] font-semibold">
        {words.map((w, i) => (
          <span key={i} className="gt-sign-on inline-block" style={{ "--d": `${0.55 + i * 0.28}s` }}>{w}{i < words.length - 1 ? " " : ""}</span>
        ))}
      </h1>
      <p className="gt-display gt-sign-on mt-3 text-[clamp(0.875rem,1.6vw,1.125rem)] tracking-[0.06em]" style={{ color: "var(--gt-red-text)", "--d": `${0.7 + words.length * 0.28}s` }}>{nowPlaying}</p>
    </div>
  );
}

function Facade() {
  return (
    <div className="gt-wall" aria-hidden>
      <div className="gt-doors">
        <span className="gt-door" />
        <span className="gt-door" />
      </div>
    </div>
  );
}

function LobbyCopy({ show, latest, nowPlaying, ticket = false }) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col items-center px-4 text-center">
      <Marquee title={show.marquee} nowPlaying={nowPlaying} />
      <p className="gt-pitch mt-6 max-w-xl text-base leading-relaxed text-[var(--gt-text)]/80 md:text-lg">{show.pitch}</p>
      <p className="gt-small gt-latest mt-6">
        Latest, {latest.when}: <span className="text-[var(--gt-text)]">{latest.title}</span>
      </p>
      {/* with the ticket on screen, the opening-night date is printed on the ticket instead */}
      {!ticket && <p className="gt-small mt-2">Opening night is {show.openingNightLabel}</p>}
    </div>
  );
}

// A strip of curtain. Edges lift first and the middle lags, so the hem scallops like fabric
// being drawn up. All of it is CSS reading one variable (--c), so it costs one style write.
function Curtain({ progress }) {
  return (
    <motion.div className="gt-curtain" style={{ "--c": progress }} aria-hidden>
      {Array.from({ length: CURTAIN_STRIPS }, (_, i) => {
        const fromCentre = Math.abs(i - (CURTAIN_STRIPS - 1) / 2) / ((CURTAIN_STRIPS - 1) / 2);
        // smooth bell: the middle lags most, falling off gently towards the wings
        const lag = 0.32 * (Math.cos(fromCentre * Math.PI) + 1) / 2;
        return <span key={i} className="gt-curtain-strip" style={{ "--lag": lag.toFixed(3) }} />;
      })}
    </motion.div>
  );
}

function Word({ progress, range, children }) {
  const opacity = useTransform(progress, [0, range[0], range[1], 1], [0, 0, 1, 1]);
  const y = useTransform(progress, [0, range[0], range[1], 1], [18, 18, 0, 0]);
  return <motion.span className="inline-block" style={{ opacity, y }}>{children}&nbsp;</motion.span>;
}

const wordRange = (i) => [0.655 + i * 0.03, 0.69 + i * 0.03];

function Caption({ progress, after, children }) {
  const opacity = useTransform(progress, [0, after, after + 0.03, 1], [0, 0, 1, 1]);
  return <motion.figcaption className="gt-small mt-4" style={{ opacity }}>{children}</motion.figcaption>;
}

function Quote({ show, progress }) {
  const words = `“${show.quote.text}”`.split(" ");
  if (!progress) {
    return (
      <figure className="pointer-events-none px-4 text-center">
        <blockquote className="gt-display text-[clamp(1.75rem,5vw,4rem)] font-medium">{words.join(" ")}</blockquote>
        <figcaption className="gt-small mt-4">{show.quote.who}</figcaption>
      </figure>
    );
  }
  return (
    <figure className="pointer-events-none px-4 text-center">
      <blockquote className="gt-display text-[clamp(1.75rem,5vw,4rem)] font-medium">
        {words.map((w, i) => <Word key={i} progress={progress} range={wordRange(i)}>{w}</Word>)}
      </blockquote>
      <Caption progress={progress} after={wordRange(words.length - 1)[1]}>{show.quote.who}</Caption>
    </figure>
  );
}

export default function Intro({ show, latest, nowPlaying }) {
  const ref = useRef(null);
  // The server can't know the motion preference, so it renders the full sequence; the client
  // swaps after hydration (getServerSnapshot = false keeps the first render identical).
  const reduced = useSyncExternalStore(subscribeMotion, () => matchMedia(REDUCE).matches, () => false);
  const [inView, setInView] = useState(true);
  const [struck, setStruck] = useState(false);
  const curtainCued = useRef(false);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  // The camera has weight: scroll drives a spring, so moves ease out after you stop scrolling.
  const p = useSpring(scrollYProgress, { stiffness: 140, damping: 30, mass: 0.6, restDelta: 0.0002 });

  // Ranges always span 0..1 (framer can hardware-accelerate scroll-linked values and a partial
  // range keeps interpolating past its last stop).
  const lobbyOpacity = useTransform(p, [0, 0.1, 1], [1, 0, 0]);
  const lobbyY = useTransform(p, [0, 0.12, 1], [0, -80, -80]);
  const doorL = useTransform(p, [0, 0.06, 0.3, 1], ["0%", "0%", "-52%", "-52%"]);
  const doorR = useTransform(p, [0, 0.06, 0.3, 1], ["0%", "0%", "52%", "52%"]);
  // The camera's travel toward the stage, for the depth view: settle as the doors open, hold for
  // the curtain, push into the arch.
  const travel = useTransform(p, [0, 0.06, 0.32, 0.7, 0.95, 1], [0.17, 0.17, 0, 0, 1, 1]);
  const [flat, setFlat] = useState(false);
  const goFlat = useCallback(() => setFlat(true), []);
  // Fallback: three plates, three speeds: the front rows rush past, the walls slide out, the arch holds.
  const backScale = useTransform(p, [0, 0.06, 0.32, 0.7, 0.95, 1], [1.14, 1.14, 1, 1, 3.1, 3.1]);
  const midScale = useTransform(p, [0, 0.06, 0.32, 0.7, 0.95, 1], [1.22, 1.22, 1, 1, 3.7, 3.7]);
  const foreScale = useTransform(p, [0, 0.06, 0.32, 0.7, 0.95, 1], [1.34, 1.34, 1, 1, 5, 5]);
  const foreY = useTransform(p, [0, 0.06, 0.32, 0.7, 0.9, 1], ["6%", "6%", "0%", "0%", "30%", "30%"]);
  // House lights: dim while the curtain rises, black out just before the strike, then lift a
  // little as the camera flies into the arch so you see it rush past.
  const houseDark = useTransform(p, [0, 0.32, 0.46, 0.6, 0.64, 0.84, 0.94, 1], [0, 0, 0.55, 0.55, 1, 1, 0.35, 0.35]);
  const curtain = useTransform(p, [0, 0.44, 0.64, 1], [0, 0, 1, 1]);
  const quoteOut = useTransform(p, [0, 0.82, 0.88, 1], [1, 1, 0, 0]);
  const setOpacity = useTransform(p, [0, 0.96, 1], [1, 1, 0]);
  // Don't draw what can't be seen once it's gone: the doors once open, the lobby text once faded.
  // The house stays drawn behind the closed doors on purpose: its big layers get rasterised
  // while you're idle in the lobby instead of in the middle of the first scroll (measured).
  const doorsVis = useTransform(p, (v) => (v > 0.31 ? "hidden" : "visible"));
  const lobbyVis = useTransform(p, (v) => (v > 0.11 ? "hidden" : "visible"));

  // The followspot strikes once the curtain is up (time-based, so it snaps like a real lamp).
  // Also drives the sound cues.
  useMotionValueEvent(p, "change", (v) => {
    if (!struck && v > 0.63 && v < 0.9) {
      setStruck(true);
      play("clunk");
    } else if (struck && (v < 0.6 || v > 0.92)) setStruck(false);
    if (v > 0.45 && !curtainCued.current) {
      curtainCued.current = true;
      play("curtain");
    } else if (v < 0.4) curtainCued.current = false;
  });

  // Decode the house photos up front so the first frame they're drawn never waits on a decode.
  useEffect(() => {
    ref.current?.querySelectorAll(".gt-set img").forEach((im) => im.decode?.().catch(() => {}));
  }, [reduced]);

  // Pause the marquee bulbs when the lobby is off screen.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // The sign power-up is armed by an inline script before first paint (see page.js); clear it
  // once it has played so it never replays mid-visit.
  useEffect(() => {
    const root = document.documentElement;
    if (!("gtPowerup" in root.dataset)) return;
    const t = setTimeout(() => delete root.dataset.gtPowerup, SIGN_POWERUP_MS + 1000);
    return () => clearTimeout(t);
  }, []);

  if (reduced) {
    return (
      <section ref={ref} id="lobby" className="relative">
        <div className="gt-wall gt-wall-static flex min-h-svh flex-col items-center justify-center py-24">
          <LobbyCopy show={show} latest={latest} nowPlaying={nowPlaying} />
        </div>
        <div id="stage" className="relative h-[80svh] overflow-hidden">
          <div className="gt-set">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img alt="" {...img("stage-dark")} loading="lazy" decoding="async" />
            <div className="gt-opening" />
          </div>
          <div className="absolute inset-0 flex items-center justify-center"><Quote show={show} /></div>
        </div>
      </section>
    );
  }

  return (
    <section ref={ref} id="lobby" className={`relative h-[440svh] ${inView ? "" : "gt-paused"}`} aria-label="Lobby and curtain">
      {/* nav target for the Stage: where the curtain starts to rise */}
      <span id="stage" className="absolute left-0 top-[42%]" aria-hidden />
      <div className="sticky top-0 h-svh overflow-hidden">
        <motion.div className="absolute inset-0" style={{ opacity: setOpacity }}>
          {flat ? (
            <>
              {/* back plate: the arch, the opening and our curtain */}
              <motion.div className="gt-set" style={{ scale: backScale }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img alt="The Grand Theatre's proscenium arch seen from the balcony" {...img("plate-back")} decoding="async" />
                <div className="gt-opening">
                  <Curtain progress={curtain} />
                </div>
              </motion.div>
              {/* mid plate: walls, boxes, lower balcony */}
              <motion.div className="gt-set" style={{ scale: midScale }} aria-hidden>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img alt="" {...img("plate-mid")} decoding="async" />
              </motion.div>
              {/* fore plate: the front rows */}
              <motion.div className="gt-set" style={{ scale: foreScale, y: foreY }} aria-hidden>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img alt="" {...img("plate-fore")} decoding="async" className="gt-fore" />
                {/* the empty front rows fall into shadow, so the stage reads far away */}
                <span className="gt-front-fade" />
              </motion.div>
            </>
          ) : (
            <DepthHouse travel={travel} onFail={goFlat}>
              <div className="gt-opening">
                <Curtain progress={curtain} />
              </div>
            </DepthHouse>
          )}
          {/* house lights down: darkens the room, leaves a pool on the stage */}
          <motion.div className="gt-house" style={{ opacity: houseDark }} aria-hidden />
        </motion.div>

        {/* the followspot strike + the quote */}
        <motion.div className="absolute inset-0" style={{ opacity: quoteOut }}>
          <motion.div
            className="gt-strike"
            initial={false}
            animate={struck ? { scale: 1, opacity: 1 } : { scale: 0.15, opacity: 0 }}
            transition={struck ? { type: "spring", stiffness: 260, damping: 24 } : { duration: 0.25, ease: [0.55, 0, 1, 0.45] }}
            aria-hidden
          >
            <Dust active={struck} />
          </motion.div>
          <motion.div
            className="gt-flash"
            initial={false}
            style={{ visibility: "hidden" }}
            animate={struck ? { opacity: [0, 0.22, 0], visibility: "visible", transitionEnd: { visibility: "hidden" } } : { opacity: 0, visibility: "hidden" }}
            transition={{ duration: 0.38, times: [0, 0.15, 1] }}
            aria-hidden
          />
          <div className="absolute inset-0 flex items-center justify-center">
            <Quote show={show} progress={p} />
          </div>
        </motion.div>

        {/* The facade, split so the doors can open */}
        <motion.div className="gt-facade gt-facade-l" style={{ x: doorL, visibility: doorsVis }}><Facade /></motion.div>
        <motion.div className="gt-facade gt-facade-r" style={{ x: doorR, visibility: doorsVis }}><Facade /></motion.div>

        <motion.div className="absolute inset-x-0 top-0 flex pt-[max(72px,11svh)]" style={{ opacity: lobbyOpacity, y: lobbyY, visibility: lobbyVis }}>
          <LobbyCopy show={show} latest={latest} nowPlaying={nowPlaying} ticket />
        </motion.div>

        <motion.div className="gt-hint absolute left-1/2 -translate-x-1/2" style={{ visibility: lobbyVis }}>
          <Ticket progress={p} title={show.marquee} act={nowPlaying} date={`Opening night ${show.openingNightLabel}`} />
        </motion.div>
      </div>
    </section>
  );
}
