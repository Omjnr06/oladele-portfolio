"use client";
import { useEffect, useRef, useState } from "react";

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The play/repeat/close logic shared by the headline's animated words (OnePlace; kept separate so another word can reuse it).
 * Plays once ~0.7s after arrival when `auto`, and on hover (tap on a phone); keeps repeating while
 * hovered, then closes. `cycle` / `close` are the CSS animation names that end one round and the
 * closing. Nothing plays under reduced motion, and nothing plays on arrival in automated browsers.
 */
export function useWordToy({ cycle, close, auto = true }) {
  const [run, setRun] = useState(false);
  const [closing, setClosing] = useState(false);
  const [n, setN] = useState(0);
  const hover = useRef(false);
  const play = () => {
    if (reduced()) return;
    setClosing(false);
    setN((x) => x + 1);
    setRun(true);
  };

  const latest = useRef(null);
  useEffect(() => {
    latest.current = play;
  });

  useEffect(() => {
    if (!auto || navigator.webdriver || reduced()) return;
    const t = setTimeout(() => latest.current?.(), 700);
    return () => clearTimeout(t);
  }, [auto]);

  return {
    run,
    closing,
    n,
    wordProps: {
      "data-run": run || undefined,
      onPointerEnter: () => {
        hover.current = true;
        if (!run || closing) play();
      },
      onPointerLeave: () => (hover.current = false),
    },
    onCycleEnd: (e) => {
      if (e.animationName !== cycle) return;
      if (hover.current) setN((x) => x + 1);
      else setClosing(true);
    },
    onCloseEnd: (e) => {
      if (e.animationName !== close) return;
      setClosing(false);
      setRun(false);
    },
  };
}
