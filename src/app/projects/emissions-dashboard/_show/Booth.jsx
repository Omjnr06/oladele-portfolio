"use client";
import { useRef, useState, useSyncExternalStore } from "react";
import { m as motion, useScroll, useTransform } from "framer-motion";
import { useReducedPref } from "./motionPref";
import { play } from "./sound";
import SystemMap from "./SystemMap";

// Tech (the Booth): the camera pulls back up into the control booth (the window), then a lighting
// board where each fader is one part of how it's built. Click or drag a fader up to draw that part's
// diagram. The open exhibit lives in the URL hash (#booth-schema), so links from Decisions and deep
// links land on it. The decisions behind each part open in place.

const PHOTO = "/assets/theatre/grand-theatre-tourism-95";
const TRAVEL = 72; // px a knob travels; matches .gt-fader[aria-selected] in show.css
const subHash = (cb) => {
  addEventListener("hashchange", cb);
  return () => removeEventListener("hashchange", cb);
};

// ---------- The window: looking down at the stage through the booth glass.
function BoothWindow() {
  const ref = useRef(null);
  const reduced = useReducedPref();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  // Pull back: start pressed against the glass, settle by the time the window is mid-screen.
  const scale = useTransform(scrollYProgress, [0, 0.55, 1], [1.4, 1, 1]);
  const y = useTransform(scrollYProgress, [0, 0.55, 1], ["-6%", "0%", "0%"]);
  const glass = useTransform(scrollYProgress, [0, 0.55, 1], [0, 1, 1]);
  return (
    <figure ref={ref} className="gt-booth-window">
      <motion.img
        src={`${PHOTO}-1920.webp`}
        srcSet={[640, 1280, 1920].map((w) => `${PHOTO}-${w}.webp ${w}w`).join(", ")}
        sizes="(min-width: 1184px) 1152px, 100vw"
        width={1920}
        height={1280}
        loading="lazy"
        decoding="async"
        alt="The Grand's auditorium from high up in the house, looking down past the seats to the stage"
        style={reduced ? undefined : { scale, y }}
      />
      <span className="gt-booth-house" aria-hidden="true" />
      <motion.span className="gt-booth-glass" aria-hidden="true" style={reduced ? undefined : { opacity: glass }} />
      <span className="gt-booth-sill" aria-hidden="true" />
    </figure>
  );
}

// ---------- Diagrams. Real text in boxes, so they read on a phone and to a screen reader.
function Flow({ stages }) {
  return (
    <ol className="gt-flow">
      {stages.map((s, i) => (
        <li key={s.name} className="gt-flow-stage" style={{ "--i": i }}>
          {i > 0 && <span className="gt-flow-arrow" aria-hidden="true" />}
          <div className="gt-dg-box">
            <p className="gt-dg-step">{String(i + 1).padStart(2, "0")}</p>
            <p className="gt-dg-name">{s.name}</p>
            {s.items && (
              <ul className="gt-dg-items">
                {s.items.map((it) => <li key={it}>{it}</li>)}
              </ul>
            )}
            {s.ladder && (
              <ol className="gt-ladder">
                {s.ladder.map((it, j) => (
                  <li key={it} className={j === s.ladder.length - 1 ? "gt-ladder-last" : undefined}>{it}</li>
                ))}
              </ol>
            )}
            {s.note && <p className="gt-dg-note">{s.note}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

function Stack({ layers, side, wrap }) {
  return (
    <div className="gt-stack">
      <p className="gt-stack-wrap-label">{wrap}</p>
      <ol className="gt-flow gt-flow-3">
        {layers.map((l, i) => (
          <li key={l.name} className="gt-flow-stage" style={{ "--i": i }}>
            {i > 0 && <span className="gt-flow-arrow gt-flow-arrow-both" aria-hidden="true" />}
            <div className="gt-dg-box">
              <p className="gt-dg-name">{l.name}</p>
              <p className="gt-dg-tech">{l.tech}</p>
              <p className="gt-dg-note">{l.note}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="gt-stack-side" style={{ "--i": layers.length }}>
        <p className="gt-dg-name">{side.name}</p>
        <p className="gt-dg-tech">{side.tech}</p>
      </div>
    </div>
  );
}

const TAG_LABEL = { confirmed: "Confirmed", inferred: "Inferred", default: "Default" };
function Confidence({ tags, example }) {
  const estimates = example.rows.filter((r) => r.tag !== "confirmed").length;
  return (
    <div className="gt-conf">
      <dl className="gt-conf-legend">
        {Object.entries(tags).map(([tag, text], i) => (
          <div key={tag} style={{ "--i": i }}>
            <dt><span className={`gt-tag gt-tag-${tag}`}>{TAG_LABEL[tag]}</span></dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
      <figure className="gt-conf-example" style={{ "--i": 3 }}>
        <figcaption className="gt-dg-name">{example.title}</figcaption>
        <table className="gt-conf-table">
          <thead>
            <tr><th scope="col">Field</th><th scope="col">Value</th><th scope="col">Tag</th><th scope="col">Where it came from</th></tr>
          </thead>
          <tbody>
            {example.rows.map((r) => (
              <tr key={r.field}>
                <th scope="row">{r.field}</th>
                <td>{r.value}</td>
                <td><span className={`gt-tag gt-tag-${r.tag}`}>{TAG_LABEL[r.tag]}</span></td>
                <td className="gt-conf-from">{r.from}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="gt-conf-bar" aria-hidden="true">
          {example.rows.map((r) => <span key={r.field} className={`gt-tag-fill-${r.tag}`} />)}
        </div>
        <p className="gt-small mt-3">
          {estimates} of {example.rows.length} values here are estimates. Added up across every entry, that share is what the public report can disclose.
        </p>
      </figure>
    </div>
  );
}

const fmtDay = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
function Schema({ versions, changes }) {
  const [vid, setVid] = useState(versions[versions.length - 1].id);
  const v = versions.find((x) => x.id === vid);
  const first = new Set(versions[0].groups.flatMap((g) => g.tables));
  const last = new Set(versions[versions.length - 1].groups.flatMap((g) => g.tables));
  const isFirst = v === versions[0];
  const count = v.groups.filter((g) => !g.later).flatMap((g) => g.tables).length;
  const later = v.groups.filter((g) => g.later).flatMap((g) => g.tables).length;
  return (
    <div className="gt-schema">
      <div className="gt-seg" role="group" aria-label="Schema version">
        {versions.map((x) => (
          <button key={x.id} type="button" aria-pressed={x.id === vid} onClick={() => { setVid(x.id); play("tick"); }}>
            {x.label}, {fmtDay(x.date)}
          </button>
        ))}
      </div>
      <p className="gt-small mt-3">
        {v.caption}: {count} tables{later ? `, plus ${later} ${isFirst ? "not designed yet" : "saved for later"}` : ""}.
        {isFirst ? " Faded tables are gone by v3." : " Red tables are new since v1. v2 was the first migration."}
      </p>
      <div key={vid} className="gt-schema-groups">
        {v.groups.map((g, gi) => (
          <div key={g.name} className="gt-schema-group" style={{ "--i": gi }}>
            <p className="gt-schema-group-name">{g.name}</p>
            <ul>
              {g.tables.map((t) => {
                const gone = isFirst && !last.has(t);
                const added = !isFirst && !first.has(t);
                return (
                  <li key={t} className={`gt-chip${gone ? " gt-chip-gone" : ""}${added ? " gt-chip-new" : ""}${g.later ? " gt-chip-later" : ""}`}>
                    {t}
                    {gone && <span className="sr-only"> (gone by v3)</span>}
                    {added && <span className="sr-only"> (new since v1)</span>}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      <div className="gt-schema-changes">
        <p className="gt-dg-name">What changed from v1 to v3</p>
        <ul className="gt-dg-items">
          {changes.map((c) => <li key={c}>{c}</li>)}
        </ul>
      </div>
    </div>
  );
}

function Diagram({ d }) {
  if (d.kind === "flow") return <Flow stages={d.stages} />;
  if (d.kind === "stack") return <Stack {...d} />;
  if (d.kind === "confidence") return <Confidence {...d} />;
  if (d.kind === "schema") return <Schema {...d} />;
  if (d.kind === "system") return <SystemMap d={d} />;
  return null;
}

// ---------- The lighting board.
export default function Booth({ exhibits }) {
  const ids = exhibits.map((e) => e.id);
  const hash = useSyncExternalStore(subHash, () => location.hash, () => "");
  const [active, setActive] = useState(ids[0]);
  const [seenHash, setSeenHash] = useState("");
  const tabs = useRef({});
  // A new #booth-… hash (a link from Decisions, a deep link) moves the faders. Any other hash
  // (a cue, a scene) leaves the board as it was.
  if (hash !== seenHash) {
    setSeenHash(hash);
    const fromHash = hash.startsWith("#booth-") ? hash.slice(7) : null;
    if (fromHash && ids.includes(fromHash)) setActive(fromHash);
  }

  const select = (id, focus = false) => {
    if (id === active) return;
    // Keep the open fader in the URL without jumping the page.
    history.replaceState(history.state, "", `#booth-${id}`);
    setSeenHash(`#booth-${id}`);
    setActive(id);
    play("tick");
    if (focus) tabs.current[id]?.focus();
  };
  // Dragging: the knob follows the pointer; past halfway it takes the board. Letting go settles it.
  const [drag, setDrag] = useState(null); // { id, y0, base, offset }
  const dragged = useRef(false);
  const onDown = (e, id) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragged.current = false;
    const base = id === active ? TRAVEL : 0;
    setDrag({ id, y0: e.clientY, base, offset: base });
  };
  const onMove = (e) => {
    if (!drag) return;
    const dy = drag.y0 - e.clientY;
    if (Math.abs(dy) > 4) dragged.current = true;
    const offset = Math.max(0, Math.min(TRAVEL, drag.base + dy));
    setDrag({ ...drag, offset });
    if (offset > TRAVEL / 2 && drag.id !== active) select(drag.id);
  };
  const onUp = () => setDrag(null);
  const onClick = (id) => {
    if (dragged.current) { dragged.current = false; return; } // a drag isn't also a click
    select(id);
  };

  const onKey = (e, i) => {
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: ids.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    select(ids[(to + ids.length) % ids.length], true);
  };

  return (
    <>
      <BoothWindow />
      <div className="gt-console">
        {ids.map((id) => <span key={id} id={`booth-${id}`} className="gt-anchor" aria-hidden="true" />)}
        <div className="gt-board-row">
          <div role="tablist" aria-label="How it's built" className="gt-board">
            {exhibits.map((e, i) => {
              const on = e.id === active;
              return (
                <button
                  key={e.id}
                  ref={(el) => { tabs.current[e.id] = el; }}
                  type="button"
                  role="tab"
                  id={`gt-fader-${e.id}`}
                  aria-selected={on}
                  aria-controls={`gt-exhibit-${e.id}`}
                  tabIndex={on ? 0 : -1}
                  className="gt-fader"
                  onClick={() => onClick(e.id)}
                  onKeyDown={(ev) => onKey(ev, i)}
                >
                  <span className="gt-fader-ch" aria-hidden="true">{i + 1}</span>
                  <span
                    className="gt-fader-rail"
                    aria-hidden="true"
                    onPointerDown={(ev) => onDown(ev, e.id)}
                    onPointerMove={onMove}
                    onPointerUp={onUp}
                    onPointerCancel={onUp}
                  >
                    <span className="gt-fader-track">
                      <span
                        className={`gt-fader-knob${drag?.id === e.id ? " gt-fader-knob-drag" : ""}`}
                        style={drag?.id === e.id ? { transform: `translateY(${-drag.offset}px)` } : undefined}
                      />
                    </span>
                  </span>
                  <span className="gt-fader-label">{e.label}</span>
                </button>
              );
            })}
          </div>
          <p className="gt-small gt-board-hint">Click or drag a fader up to see how that part works.</p>
        </div>

        {exhibits.map((e) => (
          <div
            key={e.id}
            id={`gt-exhibit-${e.id}`}
            role="tabpanel"
            aria-labelledby={`gt-fader-${e.id}`}
            hidden={e.id !== active}
            className="gt-exhibit"
          >
            <h3 className="gt-display text-[clamp(1.75rem,4vw,2.5rem)] font-semibold">{e.title}</h3>
            <p className="mt-4 max-w-prose leading-relaxed text-[var(--gt-text)]/80">{e.body}</p>
            <div className="gt-diagram">
              <Diagram d={e.diagram} />
            </div>
            {e.tags && <p className="gt-small mt-6">Built with {e.tags.join(", ")}.</p>}
            <div className="gt-why">
              <p className="gt-dg-name">The decisions behind it</p>
              <ul>
                {e.decisions.map((d) => (
                  <li key={d.id}>
                    <details>
                      <summary>
                        <span className="gt-why-n">{d.number}</span>
                        <span>{d.call}</span>
                      </summary>
                      <p>{d.why}</p>
                      {d.quote && <p className="gt-why-quote">&ldquo;{d.quote}&rdquo;</p>}
                    </details>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
