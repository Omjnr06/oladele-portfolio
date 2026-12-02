"use client";
import { usePrefs } from "@/lib/prefs";

// In the Windows look the desktop hosts the show in its own window (TheatreApp, a frame of this
// page). The copy of the page under the desktop then stands down entirely: otherwise its fixed UI
// (top bar, room nav), which is portalled to the body, would float over the desktop, and two shows
// would run at once. Inside that frame the theme is off, so the show renders there as normal.
export default function ShowGate({ children }) {
  const { pack } = usePrefs();
  return pack === "windows" ? null : children;
}
