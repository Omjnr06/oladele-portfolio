"use client";
import { useId } from "react";
import { useWordToy } from "./useWordToy";

/**
 * "one place" in the /grind headline: a spreadsheet, an email and a sticky note
 * (a search spread across tools) pop up scattered above the words, arc over one by one and drop into a
 * single folder, which squashes as each lands (each paper's inside lines fade, leaving a tidy stack);
 * the letters hop as the last one goes in and a check
 * draws itself. Line art, with nothing filled to hide things behind, so it works on
 * every background (dots, ruled paper): the folder's pocket is a clip line the papers slide below.
 * Sits just after the words (out of the text flow), so the headline never moves or rewraps.
 */
function Folder({ clip }) {
  return (
    <svg viewBox="0 0 40 24" className="inbox-svg" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <clipPath id={clip}>
          <rect x="-40" y="-40" width="120" height="55.5" />
        </clipPath>
      </defs>
      <g className="inbox-folder">
        <g clipPath={`url(#${clip})`}>
          <path d="M11.5 23V11.5h5.2l1.6 1.6h10.2V23" />
          <path className="inbox-tab" d="M11.5 11.5h5.2l1.6 1.6h-6.8z" />
          <g className="inbox-sheet inbox-a">
            <rect x="-3.5" y="-4.5" width="7" height="9" rx="0.8" />
            <path className="inbox-detail" d="M-3.5-1.5h7M-3.5 1.5h7M0-4.5v9" strokeWidth="0.9" />
          </g>
          <g className="inbox-sheet inbox-b">
            <rect x="-4.5" y="-3" width="9" height="6" rx="0.8" />
            <path className="inbox-detail" d="M-4.5-3L0 .4 4.5-3" strokeWidth="0.9" />
          </g>
          <g className="inbox-sheet inbox-c">
            <rect x="-3.5" y="-4.5" width="7" height="9" rx="0.8" />
            <path className="inbox-detail" d="M-2-2h4M-2 0h4M-2 2h2.4" strokeWidth="0.9" />
          </g>
        </g>
        <path d="M9.8 15.5h20.4l-1.5 7.5H11.3z" />
      </g>
      <path className="inbox-check" d="M31.6 8.6l1.7 1.8 3.4-3.9" pathLength="1" />
    </svg>
  );
}

export function OnePlace({ children, auto = true }) {
  const clip = `inbox-clip-${useId().replace(/:/g, "")}`;
  const { run, closing, n, wordProps, onCycleEnd, onCloseEnd } = useWordToy({ cycle: "inbox-cycle", close: "word-close", auto });

  return (
    <span className="inbox-word" {...wordProps}>
      <span key={`w${n}`}>
        {/* a space can't be its own inline-block (it would collapse), so only letters are wrapped */}
        {[...children].map((c, i) =>
          c === " " ? " " : (
            <span key={i} className="inbox-letter" style={{ "--i": i }}>
              {c}
            </span>
          ),
        )}
      </span>
      {run && (
        <span aria-hidden className="inbox-slot" data-closing={closing || undefined} onAnimationEnd={onCloseEnd}>
          <span key={`f${n}`} className="inbox-figure" onAnimationEnd={onCycleEnd}>
            <Folder clip={clip} />
          </span>
        </span>
      )}
    </span>
  );
}
