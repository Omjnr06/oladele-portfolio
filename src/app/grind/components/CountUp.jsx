"use client";
import { useEffect, useState } from "react";

/**
 * A number that counts up from 0 once on arrival (ease-out, under a second). Rendered at its final value
 * on the server, and the final value also holds the width, so the button never changes size while it counts.
 * Shows the final value straight away under reduced motion and in automated browsers.
 */
export function CountUp({ value, duration = 900 }) {
  const [shown, setShown] = useState(value);

  useEffect(() => {
    if (!value || navigator.webdriver || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      setShown(Math.round(value * (1 - (1 - t) ** 3)));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  return (
    <span className="inline-grid tabular-nums">
      <span className="invisible [grid-area:1/1]" aria-hidden>{value.toLocaleString()}</span>
      <span className="text-right [grid-area:1/1]">{shown.toLocaleString()}</span>
    </span>
  );
}
