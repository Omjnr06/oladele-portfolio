"use client";
import { useEffect, useRef, useState } from "react";
import { useShell } from "../context";
import CaseStudyApp from "./CaseStudyApp";
import "./apps.css";

// The Grand Theatre show in the Windows look: the real page running in a frame (so its scroll
// staging works exactly as it does full screen), with the formal write-up one tab away. Inside the
// frame the site drops its theme (see prefs.js), and the show's own links to the formal case study
// or the projects list come back here as messages instead of navigating the frame.

export default function TheatreApp({ win, open }) {
  const { actions } = useShell();
  const showPath = win.path;
  const studyPath = `${showPath}/case-study`;
  const [view, setView] = useState(() => (win.url?.endsWith("/case-study") ? "study" : "show"));
  const [src] = useState(() => showPath + (location.pathname === showPath ? location.hash : ""));
  const [loaded, setLoaded] = useState(false);
  const frame = useRef(null);

  const show = (next) => {
    setView(next);
    const url = next === "study" ? studyPath : showPath;
    actions?.patch(win.id, { url });
    if (location.pathname !== url) history.replaceState(history.state, "", url);
  };

  useEffect(() => {
    const onMessage = (e) => {
      if (e.origin !== location.origin || e.source !== frame.current?.contentWindow || e.data?.type !== "omj-open") return;
      const href = String(e.data.href);
      if (new URL(href, location.origin).pathname === studyPath) show("study");
      else open(href);
    };
    addEventListener("message", onMessage);
    return () => removeEventListener("message", onMessage);
  });

  return (
    <div className="wa">
      <div className="wa-cmd">
        <button type="button" className="wa-cmd-btn" aria-pressed={view === "show"} onClick={() => show("show")}>
          The show
        </button>
        <button type="button" className="wa-cmd-btn" aria-pressed={view === "study"} onClick={() => show("study")}>
          Formal case study
        </button>
        <span className="wa-cmd-sep" aria-hidden />
        <a className="wa-cmd-btn" href={view === "study" ? studyPath : showPath} target="_blank" rel="noopener noreferrer">
          Open in a new tab
        </a>
      </div>
      <div className="wa-theatre">
        <iframe
          ref={frame}
          src={src}
          title="The Grand Theatre carbon dashboard, a case study told as a show"
          className="wa-theatre-frame"
          data-hidden={view !== "show" ? "" : undefined}
          onLoad={() => setLoaded(true)}
        />
        {view === "show" && !loaded && <div className="wa-loading wa-theatre-wait">Raising the curtain…</div>}
        {view === "study" && (
          <div className="wa-theatre-study">
            <CaseStudyApp win={win} />
          </div>
        )}
      </div>
    </div>
  );
}
