"use client";
import { useEffect, useRef, useState } from "react";

/**
 * A case study's version history as a git log: newest last, each entry a real commit with its message,
 * what changed and a short excerpt of that era's code. Plays once when it scrolls into view: Terminal
 * types each message out, Paper writes it in. Without JS, or with reduced motion, it's simply there.
 */
export default function GitLog({ entries }) {
  const ref = useRef(null);
  const [state, setState] = useState(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    setState("wait");
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        setState("on");
        io.disconnect();
      },
      { rootMargin: "0px 0px -15% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <ol ref={ref} data-state={state ?? undefined} className="git-log relative ml-1 space-y-10 border-l border-line pl-6 paper:border-l-2 paper:border-[color-mix(in_srgb,var(--color-accent)_35%,transparent)]">
      {entries.map((e, i) => (
        <li key={e.hash} className="git-log-entry relative" style={{ "--i": i }}>
          <span aria-hidden className="absolute -left-[29px] top-1 h-2.5 w-2.5 rounded-full bg-accent ring-4 ring-panel paper:-left-[30px] paper:ring-[#fffdf8]" />
          <p className="font-mono text-[11px] text-muted">
            <span className="text-warn-soft paper:text-warn">commit {e.hash}</span>
            <span className="px-2">·</span>
            {e.repo}
            <span className="px-2">·</span>
            {e.date}
          </p>
          <p className="git-log-msg mt-2 font-semibold text-bright paper:font-hand paper:text-2xl paper:font-normal paper:leading-snug paper:text-accent">{e.title}</p>
          <p className="mt-2 max-w-prose text-bright/70">{e.body}</p>
          {e.code && (
            <pre className="mt-4 overflow-x-auto rounded-lg border border-line bg-ink/60 p-4 font-mono text-[12px] leading-relaxed text-bright/80 paper:rounded-sm paper:bg-[#fbf9f3]">
              <code>{e.code}</code>
            </pre>
          )}
        </li>
      ))}
    </ol>
  );
}
