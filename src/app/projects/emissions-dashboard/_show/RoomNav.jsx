"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { fontVars } from "./fonts";
import { createPortal } from "react-dom";
import Link from "next/link";
import { AnimatePresence, m as motion, useReducedMotion } from "framer-motion";
import { play, restoreSound, setSound, soundOn, subscribeSound } from "./sound";

// Fixed room nav + top bar. Portalled to <body> because template.js wraps pages in a transformed
// element, which would break position: fixed.

const noop = () => () => {};
const snappy = { type: "spring", stiffness: 550, damping: 38, mass: 0.8 };

export default function RoomNav({ rooms, studyHref }) {
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const sound = useSyncExternalStore(subscribeSound, soundOn, () => false);

  useEffect(() => restoreSound(), []);
  const [active, setActive] = useState(rooms[0].id);
  const reduced = useReducedMotion();

  useEffect(() => {
    // The active room is the last one whose top has passed the middle of the screen.
    let raf = 0;
    const update = () => {
      raf = 0;
      const mid = innerHeight / 2;
      let current = rooms[0].id;
      for (const r of rooms) {
        const el = document.getElementById(r.id);
        if (el && el.getBoundingClientRect().top <= mid) current = r.id;
      }
      setActive(current);
    };
    const onScroll = () => (raf ||= requestAnimationFrame(update));
    update();
    addEventListener("scroll", onScroll, { passive: true });
    return () => {
      removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [rooms]);

  // On phones the nav scrolls sideways: keep the active room in view (nav only, never the page).
  useEffect(() => {
    const btn = document.getElementById(`gt-nav-${active}`);
    const nav = btn?.parentElement;
    if (!nav || nav.scrollWidth <= nav.clientWidth) return;
    const left = btn.offsetLeft - (nav.clientWidth - btn.offsetWidth) / 2;
    nav.scrollTo({ left, behavior: reduced ? "auto" : "smooth" });
  }, [active, reduced]);

  // Any in-page link (a decision's "See how it's built", a deep link inside the page) remembers
  // where you were, and a Back button takes you there. Using the room nav or going back clears it.
  // It remembers the link itself and where it sat on screen, not a scroll position: rooms above it
  // can change height in between (Tech's deploy walk-through is 3 screens long, other exhibits
  // aren't), and Back should still land on the same thing.
  const [back, setBack] = useState(null);
  useEffect(() => {
    const onClick = (e) => {
      const a = e.target.closest?.('a[href^="#"]');
      if (a && a.closest(".gt")) setBack({ el: a, at: a.getBoundingClientRect().top, y: scrollY });
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  const goBack = () => {
    const top = back.el.isConnected ? back.el.getBoundingClientRect().top + scrollY - back.at : back.y;
    scrollTo({ top, behavior: reduced ? "auto" : "smooth" });
    setBack(null);
    play("tick");
  };

  const go = (id) => {
    setBack(null);
    const el = document.getElementById(id);
    if (!el) return;
    const top = el.getBoundingClientRect().top + scrollY;
    scrollTo({ top: id === rooms[0].id ? 0 : top, behavior: reduced ? "auto" : "smooth" });
    history.replaceState(null, "", `#${id}`);
    play("tick");
  };

  const onKey = (e, i) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const next = rooms[(i + (e.key === "ArrowRight" ? 1 : -1) + rooms.length) % rooms.length];
    document.getElementById(`gt-nav-${next.id}`)?.focus();
  };

  if (!mounted) return null;
  return createPortal(
    <div className={`gt ${fontVars}`}>
      <nav className="gt-top" aria-label="Leave the show">
        <Link href="/projects">Back to projects</Link>
        <Link href={studyHref} aria-label="Read the formal case study"><span className="gt-top-long">Read the formal case study</span><span className="gt-top-short">Formal case study</span></Link>
      </nav>
      <button type="button" className="gt-sound" aria-pressed={sound} onClick={() => setSound(!sound)} title={sound ? "Turn sound off" : "Turn sound on"}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M11 5 6 9H3v6h3l5 4V5z" />
          {sound ? <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /> : <path d="m16 9 5 6M21 9l-5 6" />}
        </svg>
        <span className="sr-only">Sound</span>
      </button>
      <AnimatePresence>
        {back !== null && (
          <motion.button
            key="back"
            type="button"
            className="gt-back"
            onClick={goBack}
            style={{ x: "-50%" }}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0, transition: reduced ? { duration: 0 } : snappy }}
            exit={{ opacity: 0, y: 6, transition: { duration: 0.12 } }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M19 12H5M11 18l-6-6 6-6" /></svg>
            Back to where you were
          </motion.button>
        )}
      </AnimatePresence>
      <nav className="gt-nav" aria-label="Rooms">
        {rooms.map((r, i) => (
          <button
            key={r.id}
            id={`gt-nav-${r.id}`}
            type="button"
            title={r.label}
            aria-current={active === r.id ? "true" : undefined}
            onClick={() => go(r.id)}
            onKeyDown={(e) => onKey(e, i)}
          >
            {active === r.id && <motion.span layoutId="gt-nav-pill" className="gt-nav-pill" transition={reduced ? { duration: 0 } : snappy} />}
            <span className="relative">{r.name}</span>
          </button>
        ))}
      </nav>
    </div>,
    document.body,
  );
}
