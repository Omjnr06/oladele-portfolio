"use client";
import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { play } from "./sound";

// The Stage after the curtain: a sticky lit backdrop behind the acts. Whichever act is in the
// middle of the screen sets the lighting preset (CSS opacity crossfades). The followspot follows
// the cursor on desktop; on touch, reduced motion and under automation it sits still, centred.

function Followspot({ host }) {
  const spot = useRef(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const el = spot.current;
    const box = host.current;
    if (!el || !box) return;
    const still = reduced || navigator.webdriver || !matchMedia("(pointer: fine)").matches;
    const place = (x, y) => (el.style.transform = `translate3d(${x}px, ${y}px, 0)`);
    const centre = () => place(box.clientWidth / 2, box.clientHeight * 0.45);
    centre();
    if (still) {
      addEventListener("resize", centre);
      return () => removeEventListener("resize", centre);
    }
    let tx = box.clientWidth / 2, ty = box.clientHeight * 0.45, x = tx, y = ty, raf = 0;
    const tick = () => {
      x += (tx - x) * 0.12;
      y += (ty - y) * 0.12;
      place(x, y);
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.5 ? requestAnimationFrame(tick) : 0;
    };
    const move = (e) => {
      const r = box.getBoundingClientRect();
      tx = e.clientX - r.left;
      ty = e.clientY - r.top;
      if (!raf) raf = requestAnimationFrame(tick);
    };
    addEventListener("pointermove", move, { passive: true });
    return () => {
      removeEventListener("pointermove", move);
      cancelAnimationFrame(raf);
    };
  }, [host, reduced]);

  return <div ref={spot} className="gt-spot" aria-hidden />;
}

export default function ActsStage({ acts, children }) {
  const backdrop = useRef(null);
  const content = useRef(null);
  const current = useRef(acts[0].light);
  const [light, setLight] = useState(acts[0].light);
  const [scenesOn, setScenesOn] = useState(false);

  // Every act and intermission section carries data-light; whichever is mid-screen sets the
  // lighting preset (CSS opacity crossfades) and cues the lamp sound when it changes.
  useEffect(() => {
    const els = content.current?.querySelectorAll("[data-light]") ?? [];
    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries.find((e) => e.isIntersecting);
        const next = hit?.target.dataset.light;
        if (next && next !== current.current) {
          current.current = next;
          setLight(next);
          play("clunk");
        }
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    els.forEach((el) => io.observe(el));
    // While a scene run holds the stage, its own followspot does the lighting, so the haze beam
    // (the page's one decorative effect) steps out rather than doubling up.
    const runs = content.current?.querySelectorAll("[data-scenes]") ?? [];
    const on = new Set();
    const io2 = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => (e.isIntersecting ? on.add(e.target) : on.delete(e.target)));
        setScenesOn(on.size > 0);
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    runs.forEach((el) => io2.observe(el));
    return () => {
      io.disconnect();
      io2.disconnect();
    };
  }, [acts]);

  return (
    <div className="relative">
      <div ref={backdrop} className="gt-backdrop" data-light={light} data-scenes={scenesOn ? "" : undefined} aria-hidden>
        <div className="gt-wash gt-wash-work" />
        <div className="gt-wash gt-wash-cool" />
        <div className="gt-wash gt-wash-warm" />
        <div className="gt-wash gt-wash-show" />
        <div className="gt-wash gt-wash-house" />
        <div className="gt-haze" />
        <Followspot host={backdrop} />
      </div>
      <div ref={content} className="relative -mt-[100svh]">{children}</div>
    </div>
  );
}
