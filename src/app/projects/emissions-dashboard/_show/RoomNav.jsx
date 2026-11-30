"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { m as motion, useReducedMotion } from "framer-motion";

// Fixed room nav + top bar. Portalled to <body> because template.js wraps pages in a transformed
// element, which would break position: fixed.

const noop = () => () => {};
const snappy = { type: "spring", stiffness: 550, damping: 38, mass: 0.8 };

export default function RoomNav({ rooms, studyHref }) {
  const mounted = useSyncExternalStore(noop, () => true, () => false);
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

  const go = (id) => {
    const el = document.getElementById(id);
    if (!el) return;
    const top = el.getBoundingClientRect().top + scrollY;
    scrollTo({ top: id === rooms[0].id ? 0 : top, behavior: reduced ? "auto" : "smooth" });
    history.replaceState(null, "", `#${id}`);
  };

  const onKey = (e, i) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const next = rooms[(i + (e.key === "ArrowRight" ? 1 : -1) + rooms.length) % rooms.length];
    document.getElementById(`gt-nav-${next.id}`)?.focus();
  };

  if (!mounted) return null;
  return createPortal(
    <div className="gt">
      <div className="gt-top">
        <Link href="/projects">Back to projects</Link>
        <Link href={studyHref} aria-label="Read the formal case study"><span className="gt-top-long">Read the formal case study</span><span className="gt-top-short">Formal case study</span></Link>
      </div>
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
