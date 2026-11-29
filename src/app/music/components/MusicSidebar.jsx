"use client";
import { useEffect, useRef, useState } from "react";
import SiteNav from "../../components/SiteNav";

export default function MusicSidebar() {
  const [open, setOpen] = useState(false);
  const dock = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (!dock.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      dock.current?.querySelector(".mv-sidebar-handle")?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={dock} className="mv-sidebar-dock" data-surface="stage" data-open={open || undefined}>
      <div className="mv-sidebar-edge" aria-hidden="true" />
      <button
        type="button"
        className="mv-sidebar-handle"
        aria-expanded={open}
        aria-controls="mv-sidebar"
        aria-label={open ? "Hide navigation" : "Show navigation"}
        onClick={() => setOpen((o) => !o)}
      >
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="M9 6l6 6-6 6" />
        </svg>
        <span>menu</span>
      </button>
      <div id="mv-sidebar" className="mv-sidebar absolute left-0 top-0 h-screen w-20">
        <SiteNav page="music" />
      </div>
    </div>
  );
}
