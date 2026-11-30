"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { m as motion, useScroll, useTransform } from "framer-motion";

const REDUCE = "(prefers-reduced-motion: reduce)";
const subscribeMotion = (cb) => {
  const mq = matchMedia(REDUCE);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

// Lobby -> doors open -> house lights down -> curtain rises -> camera pushes into the arch.
// One sticky viewport scrubbed by scroll. Transform + opacity only.

const STAGE = (kind) => ({
  srcSet: [1280, 1920, 2880].map((w) => `/assets/theatre/stage-${kind}-${w}.webp ${w}w`).join(", "),
  sizes: "max(100vw, 150vh)",
  src: `/assets/theatre/stage-${kind}-1920.webp`,
});

function Bulbs() {
  return ["top", "bottom"].flatMap((side) => ["a", "b"].map((k) => <span key={side + k} className={`gt-bulbs gt-bulbs-x gt-bulbs-${side} gt-bulbs-${k}`} />))
    .concat(["left", "right"].flatMap((side) => ["a", "b"].map((k) => <span key={side + k} className={`gt-bulbs gt-bulbs-y gt-bulbs-${side} gt-bulbs-${k}`} />)));
}

function Marquee({ title, nowPlaying }) {
  return (
    <div className="gt-marquee text-center">
      <Bulbs />
      <p className="gt-kicker" style={{ color: "var(--gt-bulb)" }}>Now playing</p>
      <h1 className="gt-display mt-3 text-[clamp(2rem,6vw,4.5rem)] font-semibold">{title}</h1>
      <p className="gt-display mt-3 text-[clamp(0.875rem,1.6vw,1.125rem)] tracking-[0.12em]" style={{ color: "var(--gt-red-text)" }}>{nowPlaying}</p>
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

function LobbyCopy({ show, latest, nowPlaying }) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col items-center px-4 text-center">
      <Marquee title={show.marquee} nowPlaying={nowPlaying} />
      <p className="mt-8 max-w-xl text-base leading-relaxed text-[var(--gt-text)]/80 md:text-lg">{show.pitch}</p>
      <p className="gt-kicker mt-6">
        Latest: <span className="text-[var(--gt-text)]">{latest.title}</span> · {latest.when}
      </p>
      <p className="gt-kicker mt-2">Opening night {show.openingNightLabel}</p>
    </div>
  );
}

export default function Intro({ show, latest, nowPlaying }) {
  const ref = useRef(null);
  // The server can't know the motion preference, so it renders the full sequence; the client
  // swaps after hydration (getServerSnapshot = false keeps the first render identical).
  const reduced = useSyncExternalStore(subscribeMotion, () => matchMedia(REDUCE).matches, () => false);
  const [inView, setInView] = useState(true);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ["start start", "end end"] });

  // Every range spans 0..1 on purpose: framer-motion hardware-accelerates scroll-linked opacity,
  // and a partial range (e.g. [0, 0.1]) keeps interpolating past its last stop there.
  const lobbyOpacity = useTransform(p, [0, 0.1, 1], [1, 0, 0]);
  const lobbyY = useTransform(p, [0, 0.12, 1], [0, -80, -80]);
  const doorL = useTransform(p, [0, 0.06, 0.3, 1], ["0%", "0%", "-52%", "-52%"]);
  const doorR = useTransform(p, [0, 0.06, 0.3, 1], ["0%", "0%", "52%", "52%"]);
  const setScale = useTransform(p, [0, 0.06, 0.32, 0.66, 0.94, 1], [1.18, 1.18, 1, 1, 3.1, 3.1]);
  const litOpacity = useTransform(p, [0, 0.32, 0.46, 1], [1, 1, 0, 0]);
  const curtainY = useTransform(p, [0, 0.44, 0.64, 1], ["0%", "0%", "-104%", "-104%"]);
  const quoteOpacity = useTransform(p, [0, 0.58, 0.66, 0.8, 0.88, 1], [0, 0, 1, 1, 0, 0]);
  const quoteY = useTransform(p, [0, 0.58, 0.66, 1], [16, 16, 0, 0]);
  const setOpacity = useTransform(p, [0, 0.9, 1], [1, 1, 0]);
  const hintOpacity = useTransform(p, [0, 0.04, 1], [1, 0, 0]);

  // Pause the marquee bulbs when the lobby is off screen.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin: "0px" });
    io.observe(el);
    return () => io.disconnect();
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
            <img alt="" {...STAGE("dark")} loading="lazy" decoding="async" />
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
        {/* The house, behind the facade */}
        <motion.div className="gt-set" style={{ scale: setScale, opacity: setOpacity }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="The Grand Theatre's proscenium arch seen from the balcony" {...STAGE("dark")} decoding="async" />
          <motion.img alt="" aria-hidden {...STAGE("lit")} decoding="async" style={{ opacity: litOpacity }} />
          <div className="gt-opening">
            <motion.div className="gt-curtain" style={{ y: curtainY }} />
          </div>
        </motion.div>

        <motion.div className="absolute inset-0 flex items-center justify-center" style={{ opacity: quoteOpacity, y: quoteY }}>
          <Quote show={show} />
        </motion.div>

        {/* The facade, split so the doors can open */}
        <motion.div className="gt-facade gt-facade-l" style={{ x: doorL }}><Facade /></motion.div>
        <motion.div className="gt-facade gt-facade-r" style={{ x: doorR }}><Facade /></motion.div>

        <motion.div className="absolute inset-x-0 top-0 flex pt-[max(72px,11svh)]" style={{ opacity: lobbyOpacity, y: lobbyY }}>
          <LobbyCopy show={show} latest={latest} nowPlaying={nowPlaying} />
        </motion.div>

        <motion.p className="gt-kicker gt-hint absolute left-1/2 -translate-x-1/2 whitespace-nowrap" style={{ opacity: hintOpacity }} aria-hidden>
          Scroll to go inside
        </motion.p>
      </div>
    </section>
  );
}

function Quote({ show }) {
  return (
    <figure className="pointer-events-none px-4 text-center">
      <blockquote className="gt-display text-[clamp(1.75rem,5vw,4rem)] font-medium">&ldquo;{show.quote.text}&rdquo;</blockquote>
      <figcaption className="gt-kicker mt-4">{show.quote.who}</figcaption>
    </figure>
  );
}

