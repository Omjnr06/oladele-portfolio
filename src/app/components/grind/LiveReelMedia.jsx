"use client";
import { useEffect, useRef, useState } from "react";
import { BoardReel } from "@/app/grind/components/BoardReel";
import { loadGrindPublic } from "./publicData";

// Narrower than this (a thumbnail, Paper's taped photo) the reel is unreadable, so the still stays.
const MIN_WIDTH = 360;

/** The Grind project card's picture: the live board reel over the still, when the box is big enough to read it. */
export default function LiveReelMedia() {
  const ref = useRef(null);
  const [wide, setWide] = useState(false);
  const [rows, setRows] = useState(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWide(e.contentRect.width >= MIN_WIDTH));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!wide || rows) return;
    let on = true;
    loadGrindPublic().then((d) => on && setRows(d?.reel ?? []));
    return () => {
      on = false;
    };
  }, [wide, rows]);

  return (
    <div ref={ref} className="pointer-events-none absolute inset-0">
      {wide && rows?.length > 0 && (
        <div className="absolute inset-0 bg-ink p-4 md:p-6">
          <BoardReel rows={rows} fill className="" />
        </div>
      )}
    </div>
  );
}
