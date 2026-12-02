"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { m as motion, useScroll, useTransform } from "framer-motion";
import { useReducedPref } from "./motionPref";

// The Green Room: photos and timelapses pegged along a wall. On a wide screen the room pins and the
// camera pans along the wall as you scroll (its entrance); on phones, with reduced motion, and
// before hydration it's a plain stack you scroll through. Clips play muted, only while on screen.

const WIDE = "(min-width: 1024px)";
const subWide = (cb) => {
  const mq = matchMedia(WIDE);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
const srcSet = (src) => [640, 1280, 1920].map((w) => `${src.replace("-1920.webp", `-${w}.webp`)} ${w}w`).join(", ");
const TILTS = [-2.2, 1.6, -1.1, 2.4, -1.8, 1.2]; // fixed, so server and client agree

// Starting a clip spins up the video decoder (a one-off ~80 ms GPU stall, measured), so a clip
// only starts once it's on screen AND the scrolling has paused: the stall lands while you look,
// never mid-scroll. After that it plays while on screen and pauses when it leaves.
function Clip({ item }) {
  const ref = useRef(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let seen = false;
    let timer = 0;
    const settle = () => {
      clearTimeout(timer);
      timer = setTimeout(() => seen && setNear(true), 220);
    };
    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      if (seen) {
        if (el.currentSrc) el.play?.().catch(() => {});
        else settle();
      } else el.pause?.();
    }, { rootMargin: "0px 200px" });
    io.observe(el);
    addEventListener("scroll", settle, { passive: true });
    return () => {
      io.disconnect();
      clearTimeout(timer);
      removeEventListener("scroll", settle);
    };
  }, []);
  return (
    <video
      ref={ref}
      src={near ? item.loop : undefined}
      poster={item.poster}
      autoPlay={near}
      muted
      loop
      playsInline
      preload="none"
      aria-label={item.alt}
    />
  );
}

function Polaroid({ item, i }) {
  return (
    <figure className="gt-polaroid" style={{ "--tilt": `${TILTS[i % TILTS.length]}deg` }}>
      <span className="gt-peg" aria-hidden="true" />
      <div className="gt-polaroid-shot">
        {item.kind === "clip" ? (
          <Clip item={item} />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- pre-sized WebP set, the show's own pipeline
          <img src={item.src} srcSet={srcSet(item.src)} sizes="(min-width: 1024px) 360px, 90vw" alt={item.alt} loading="lazy" decoding="async" />
        )}
        {item.kind === "clip" && <span className="gt-polaroid-badge">Timelapse</span>}
      </div>
      <figcaption>
        <span className="gt-polaroid-caption">{item.caption}</span>
        <span className="gt-polaroid-date">{item.when}</span>
      </figcaption>
    </figure>
  );
}

function Pan({ items }) {
  const room = useRef(null);
  const track = useRef(null);
  const [dist, setDist] = useState(0);
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const measure = () => setDist(Math.max(0, el.scrollWidth - innerWidth));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      removeEventListener("resize", measure);
    };
  }, [items.length]);
  const { scrollYProgress } = useScroll({ target: room, offset: ["start start", "end end"] });
  const x = useTransform(scrollYProgress, [0, 1], [0, -dist]);
  return (
    <div ref={room} className="relative" style={{ height: `calc(100svh + ${dist}px)` }}>
      <div className="sticky top-0 flex h-svh items-center overflow-hidden">
        <span className="gt-string" aria-hidden="true" />
        <motion.ol ref={track} className="gt-pegwall gt-pegwall-pan" style={{ x }}>
          {items.map((it, i) => <li key={it.id}><Polaroid item={it} i={i} /></li>)}
        </motion.ol>
      </div>
    </div>
  );
}

// A screen before the room arrives, load and decode its photos so the pan never waits on a picture.
function useWarm() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      el.querySelectorAll("img").forEach((img) => {
        img.loading = "eager";
        img.decode?.().catch(() => {});
      });
    }, { rootMargin: "100% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return ref;
}

export default function GreenRoom({ items }) {
  const reduced = useReducedPref();
  const wide = useSyncExternalStore(subWide, () => matchMedia(WIDE).matches, () => false);
  const warm = useWarm();
  return (
    <div ref={warm}>
      {wide && !reduced && items.length > 2 ? (
        <Pan items={items} />
      ) : (
        <ol className="gt-pegwall gt-pegwall-stack">
          {items.map((it, i) => <li key={it.id}><Polaroid item={it} i={i} /></li>)}
        </ol>
      )}
    </div>
  );
}
