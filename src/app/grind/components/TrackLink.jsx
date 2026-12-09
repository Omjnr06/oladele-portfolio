"use client";
import Link from "next/link";
import { track } from "@/lib/track";

/** A link that adds one anonymous count to the site's click tally (see /api/event) when followed. */
export function TrackLink({ event, onClick, ...props }) {
  return <Link {...props} onClick={(e) => { track("grind_click", event); onClick?.(e); }} />;
}
