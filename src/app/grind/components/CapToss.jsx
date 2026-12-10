"use client";
import { useEffect, useRef, useState } from "react";

/**
 * "student" in the /grind headline, in the spirit of "Jamming" on the home page: the letters hop and a stick
 * figure in a grad cap pops up standing on the word, crouches, throws the cap, catches it, and ducks back.
 * It sits on top of the word (out of the text flow), so the headline never moves or rewraps.
 * Plays once on arrival and on hover (tap on a phone); keeps tossing while hovered. Decorative only:
 * the figure is aria-hidden and nothing plays under reduced motion or in automated browsers on arrival.
 */
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function Figure() {
  return (
    <svg viewBox="0 0 24 32" className="cap-svg" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <g className="cap-man">
      <g className="cap-legs">
        <path d="M12 22l-3.6 9M12 22l3.6 9" />
      </g>
      <g className="cap-body">
        <circle cx="12" cy="9.4" r="2.6" />
        <path d="M12 12v10" />
        <path className="cap-arm-l" d="M12 14.2l-4 4.8" />
        <path className="cap-arm-r" d="M12 14.2l4 4.8" />
        <g className="cap-hat">
          <path className="cap-board" d="M6.6 6.2L12 4l5.4 2.2L12 8.4z" />
          <path d="M9.4 7.2v1.3c0 .8 5.2.8 5.2 0V7.2" />
          <path className="cap-tassel" d="M17.4 6.2v3.4" />
        </g>
      </g>
      </g>
    </svg>
  );
}

export function CapToss({ children }) {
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

  const auto = useRef(null);
  useEffect(() => {
    auto.current = play;
  });

  useEffect(() => {
    if (navigator.webdriver || reduced()) return;
    const t = setTimeout(() => auto.current?.(), 700);
    return () => clearTimeout(t);
  }, []);

  const tossed = (e) => {
    if (e.animationName !== "cap-toss-body") return;
    if (hover.current) setN((x) => x + 1);
    else setClosing(true);
  };

  const closed = (e) => {
    if (e.animationName !== "cap-close") return;
    setClosing(false);
    setRun(false);
  };

  return (
    <span
      className="cap-word"
      data-run={run || undefined}
      onPointerEnter={() => {
        hover.current = true;
        if (!run || closing) play();
      }}
      onPointerLeave={() => (hover.current = false)}
    >
      <span key={`w${n}`} className="cap-letters">
        {[...children].map((c, i) => (
          <span key={i} className="cap-letter" style={{ "--i": i }}>
            {c}
          </span>
        ))}
      </span>
      {run && (
        <span aria-hidden className="cap-slot" data-closing={closing || undefined} onAnimationEnd={closed}>
          <span key={`f${n}`} className="cap-figure" onAnimationEnd={tossed}>
            <Figure />
          </span>
        </span>
      )}
    </span>
  );
}
