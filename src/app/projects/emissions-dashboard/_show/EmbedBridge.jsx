"use client";
import { useEffect } from "react";

// Inside the Windows look the show runs in a frame. Links that leave the show (the formal case
// study, back to projects) go to the window that holds it, so the desktop opens them, instead of
// loading another page inside the frame. Links within the show (#rooms) and new-tab links are left alone.
export default function EmbedBridge() {
  useEffect(() => {
    let framed = false;
    try {
      framed = window.top !== window.self && window.parent.location.origin === location.origin;
    } catch {
      framed = false;
    }
    if (!framed) return;
    const onClick = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest?.("a[href]");
      if (!a || a.target === "_blank") return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || (url.pathname === location.pathname && url.hash)) return;
      e.preventDefault();
      e.stopPropagation();
      window.parent.postMessage({ type: "omj-open", href: url.pathname + url.search + url.hash }, location.origin);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  return null;
}
