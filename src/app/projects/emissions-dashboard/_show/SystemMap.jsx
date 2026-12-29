"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useMotionValueEvent, useScroll, useSpring } from "framer-motion";
import { useReducedPref } from "./motionPref";
import { play } from "./sound";
import SysIcon from "./SysIcons";

// System design: Junior's hand-drawn system design diagram, redrawn so it moves. Each piece is a real button
// (a hand-drawn icon and a plain name; the product shows when the camera is close or on hover)
// laid over one SVG of arrows.
//   - zones say who owns what: the theatre's Azure, and inside it "our code", which the registry
//     ships as Docker images (one arrow into the zone, not one per app)
//   - scroll walk-through: the drawing pins while you scroll into Tech and plays the `scroll`
//     journeys at the speed you scroll. Every arrow fills as far as you've scrolled and empties
//     again on the way back; the camera follows `camera` journeys the same way. Everything is
//     computed from the scroll position, so landing mid-way (refresh, deep link) looks right.
//     The painter writes styles straight onto the SVG each frame; React only re-renders when a
//     step changes.
//   - after it: journeys play on a timer (camera journeys zoom step by step, then pull back),
//     and pieces open their card. Buttons during the walk-through scroll to their part of it.
//   - reduced motion: no pin, no scrubbing, no camera; the buttons light whole routes.
// Positions are % of the drawing (`at` on desktop, `p` on phones, where pieces become icons with a
// short name). Arrows stop short of every piece, and their notes move off anything they'd cover.

const STEP_MS = 1500; // a timed journey step
const CAM_STEP_MS = 2100; // ...when the camera moves first
const CAM_LEAD = 450; // the ink waits this long for the camera to get there
const HOLD_MS = 1800; // the last step holds this long before the camera pulls back
const TRACK = 300; // the walk-through's scroll distance, in svh
const INTRO = 0.06; // share of it for the title card
const OUTRO = 0.07; // share for the pull back at the end
const COMPACT = 760;
const CODE = ["frontend", "api", "bot"]; // the pieces inside the "our code" zone
const ID = { x: 0, y: 0, s: 1 };
const clamp = (v) => Math.min(1, Math.max(0, v));
const easeOut = (t) => 1 - (1 - t) ** 3;
const easeInOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const mix = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, s: a.s + (b.s - a.s) * t });
const camCss = (f) => (f.s === 1 && !f.x && !f.y ? "none" : `translate(${f.x.toFixed(1)}px, ${f.y.toFixed(1)}px) scale(${f.s.toFixed(3)})`);
const key = (e) => `${e.from}>${e.to}`;
// A small, steady bow on every line so the drawing reads hand-made (same bow every render).
const bowOf = (id) => {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0;
  return ((h % 7) - 3) * 0.01;
};

export default function SystemMap({ d }) {
  const reduced = useReducedPref();
  const track = useRef(null);
  const stage = useRef(null);
  const camEl = useRef(null);
  const titleEl = useRef(null);
  const nodeEls = useRef({});
  const inkEls = useRef({});
  const headEls = useRef({});
  const noteEls = useRef({});
  const dotEls = useRef({});
  const geom = useRef(null); // what the scroll painter needs from the last render
  const painted = useRef(false); // the painter has written inline styles that need clearing
  const inkWas = useRef({}); // the fill each arrow was last painted at (only changes get written)
  const camWas = useRef("");
  const settle = useRef(0); // timer: the drawing is redrawn sharp once scrolling stops
  const doneRef = useRef(false);
  const kRef = useRef(-1);
  const handedOver = useRef(false); // just scrolled past the walk-through: don't replay its last light
  const pending = useRef(null); // a journey to play once the page has scrolled past the walk-through
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [colW, setColW] = useState(0); // the column's width: decides phone vs desktop layout
  const [dims, setDims] = useState({});
  const [jid, setJid] = useState(d.journeys[0].id);
  const [step, setStep] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [sel, setSel] = useState(null);
  const [cam, setCam] = useState(false); // the camera is following a timed journey
  const [wide, setWide] = useState(false); // ...and has pulled back to the whole route
  const [k, setK] = useState(-1); // walk-through: the step on screen (-1 = the title card)
  const [done, setDone] = useState(false); // scrolled past the walk-through

  const trackOn = !reduced;
  const inTrack = trackOn && !done;
  const scrub = inTrack && !sel;
  // From the column, never from the drawing: the drawing's own size depends on the layout.
  const compact = colW > 0 && colW < COMPACT;
  const nodes = d.nodes;
  const zones = d.zones;

  // ---- the walk-through: every step of the `scroll` journeys, in order, each an equal share
  const seq = d.scroll.flatMap((id) => {
    const j = d.journeys.find((x) => x.id === id);
    return j.steps.map((s, i) => ({ jid: id, i, edges: s.edges, camera: !!j.camera }));
  });
  const N = seq.length;
  const span = (1 - INTRO - OUTRO) / N;
  const lastJ = d.journeys.find((j) => j.id === d.scroll.at(-1));
  const locate = (p) => {
    if (p < INTRO) return { k: -1, u: 0 };
    const x = (p - INTRO) / span;
    const i = Math.min(N - 1, Math.floor(x));
    return { k: i, u: Math.min(1, x - i) };
  };

  // What's on screen: the walk-through's step while scrubbing, otherwise the timed journey.
  const shownJid = scrub ? (k >= 0 ? seq[k].jid : d.scroll[0]) : jid;
  const shownStep = scrub ? (k >= 0 ? seq[k].i : -1) : step;
  const journey = d.journeys.find((j) => j.id === shownJid);
  const last = journey.steps.length - 1;

  // ---- size of the drawing, and of each piece (names wrap, so measure them)
  useLayoutEffect(() => {
    const el = stage.current;
    const col = track.current;
    if (!el || !col) return;
    const ro = new ResizeObserver((entries) => {
      for (const e of entries) {
        if (e.target === el) setSize({ w: e.contentRect.width, h: e.contentRect.height });
        else setColW(e.contentRect.width);
      }
    });
    ro.observe(el);
    ro.observe(col);
    return () => ro.disconnect();
  }, []);
  useLayoutEffect(() => {
    const ro = new ResizeObserver(() => {
      const next = {};
      nodes.forEach((n) => {
        const f = nodeEls.current[n.id];
        if (f) next[n.id] = { w: f.offsetWidth, h: f.offsetHeight };
      });
      setDims(next);
    });
    nodes.forEach((n) => nodeEls.current[n.id] && ro.observe(nodeEls.current[n.id]));
    return () => ro.disconnect();
  }, [nodes, compact]);

  const start = (id) => {
    setSel(null);
    setJid(id);
    setStep(-1);
    setPlaying(false);
    setWide(false);
    setCam(!reduced && !!d.journeys.find((j) => j.id === id).camera);
    if (reduced) {
      setStep(d.journeys.find((j) => j.id === id).steps.length - 1);
      return;
    }
    // a frame at -1 first, so the ink resets before it draws again
    requestAnimationFrame(() => requestAnimationFrame(() => { setStep(0); setPlaying(true); }));
  };

  // ---- timed playback (after the walk-through): one step at a time, stopping on the last
  useEffect(() => {
    if (!playing || step >= last || scrub) return;
    const id = setTimeout(() => {
      setStep((s) => s + 1);
      if (step + 1 >= last) setPlaying(false);
    }, cam ? CAM_STEP_MS : STEP_MS);
    return () => clearTimeout(id);
  }, [playing, step, last, cam, scrub]);

  // ---- the camera holds on the last step, then pulls back to show the whole route
  useEffect(() => {
    if (scrub || !cam || wide || playing || step !== last || sel) return;
    const id = setTimeout(() => setWide(true), HOLD_MS);
    return () => clearTimeout(id);
  }, [scrub, cam, wide, playing, step, last, sel]);

  // ---- layout in px (nothing is drawn until the drawing has a real size)
  const W = size.w;
  const H = size.h;
  const ready = W > 240 && H > 240;
  const padX = compact ? 30 : 64;
  const padY = compact ? 26 : 40;
  const px = (x, y) => [padX + (x / 100) * (W - 2 * padX), padY + (y / 100) * (H - 2 * padY)];
  const posOf = Object.fromEntries(nodes.map((n) => [n.id, px(...(compact ? n.p : n.at))]));
  const boxOf = (id) => {
    const [x, y] = posOf[id];
    const m = dims[id] ?? { w: 0, h: 0 };
    return { x0: x - m.w / 2, y0: y - m.h / 2, x1: x + m.w / 2, y1: y + m.h / 2 };
  };
  const zoneBox = Object.fromEntries(zones.map((z) => {
    const r = compact ? z.p : z.at;
    const [x0, y0] = px(r[0], r[1]);
    const [x1, y1] = px(r[2], r[3]);
    return [`@${z.id}`, { x0, y0, x1, y1 }];
  }));

  // ---- what's lit
  let litEdges = null; // Set of edge keys, or null when nothing is lit
  let nowEdges = new Set();
  if (sel) {
    litEdges = new Set(d.edges.filter((e) => e.from === sel || e.to === sel || (e.to === "@code" && CODE.includes(sel))).map(key));
  } else if (shownStep >= 0) {
    litEdges = new Set(journey.steps.slice(0, shownStep + 1).flatMap((s) => s.edges));
    nowEdges = new Set(journey.steps[shownStep].edges);
  }
  const litNodes = new Set();
  const litZones = new Set();
  if (litEdges) {
    d.edges.forEach((e) => {
      if (!litEdges.has(key(e))) return;
      litNodes.add(e.from);
      if (e.to.startsWith("@")) litZones.add(e.to);
      else litNodes.add(e.to);
    });
    if (litZones.has("@code")) CODE.forEach((id) => litNodes.add(id));
    if (sel) litNodes.add(sel);
  }

  // ---- geometry: a gently bowed line from piece to piece, stopping just short of each
  const GAP = compact ? 4 : 7;
  const exitPoint = (b, [cx, cy], [tx, ty]) => {
    const dx = tx - cx;
    const dy = ty - cy;
    const hw = (b.x1 - b.x0) / 2 + GAP;
    const hh = (b.y1 - b.y0) / 2 + GAP;
    const s = Math.min(Math.abs(dx) > 0.01 ? hw / Math.abs(dx) : Infinity, Math.abs(dy) > 0.01 ? hh / Math.abs(dy) : Infinity, 0.9);
    return [cx + dx * s, cy + dy * s];
  };
  const geo = (e) => {
    let a = posOf[e.from];
    const toZone = e.to.startsWith("@");
    let b;
    if (toZone) {
      // into the zone at its nearest side (straight across, when that's possible)
      const z = zoneBox[e.to];
      b = [Math.min(Math.max(a[0], z.x0), z.x1), Math.min(Math.max(a[1], z.y0), z.y1)];
      b = [b[0] + (a[0] > z.x1 ? GAP : a[0] < z.x0 ? -GAP : 0), b[1]];
    } else b = posOf[e.to];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / len;
    const ny = (b[0] - a[0]) / len;
    if (e.shift) {
      const s = compact ? e.shift * 0.6 : e.shift;
      a = [a[0] + nx * s, a[1] + ny * s];
      b = [b[0] + nx * s, b[1] + ny * s];
    }
    const bow = (e.bend ?? 0) + (e.shift ? 0 : bowOf(key(e)));
    const c = [(a[0] + b[0]) / 2 + nx * bow * len, (a[1] + b[1]) / 2 + ny * bow * len];
    const p0 = exitPoint(boxOf(e.from), a, c);
    const p2 = toZone ? b : exitPoint(boxOf(e.to), b, c);
    const ang = Math.atan2(p2[1] - c[1], p2[0] - c[0]);
    const hk = compact ? 6 : 8;
    const l = [p2[0] - hk * Math.cos(ang - 0.5), p2[1] - hk * Math.sin(ang - 0.5)];
    const r = [p2[0] - hk * Math.cos(ang + 0.5), p2[1] - hk * Math.sin(ang + 0.5)];
    const f = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
    let tilt = (Math.atan2(p2[1] - p0[1], p2[0] - p0[0]) * 180) / Math.PI;
    if (tilt > 90) tilt -= 180;
    if (tilt < -90) tilt += 180;
    return {
      path: `M${f(p0)}Q${f(c)} ${f(p2)}`,
      head: `M${f(l)}L${f(p2)}L${f(r)}`,
      at: (u) => [(1 - u) ** 2 * p0[0] + 2 * u * (1 - u) * c[0] + u ** 2 * p2[0], (1 - u) ** 2 * p0[1] + 2 * u * (1 - u) * c[1] + u ** 2 * p2[1]],
      tilt,
      n: [nx, ny],
    };
  };
  const G = ready ? Object.fromEntries(d.edges.map((e) => [key(e), geo(e)])) : {};

  // ---- notes on lit arrows: try spots along the line and either side of it, and keep the first
  // that covers no piece and no other note
  const notes = [];
  if (ready && litEdges && !compact) {
    // Runs on every step change while scrolling, so it's kept cheap: a few points per candidate
    // spot, tested against piece boxes and against earlier notes as line segments.
    const boxes = nodes.map((n) => boxOf(n.id));
    const placed = []; // earlier notes: centre, direction along the text, half length
    const hits = (x, y) => {
      let c = 0;
      for (const r of boxes) if (x > r.x0 - 3 && x < r.x1 + 3 && y > r.y0 - 3 && y < r.y1 + 3) { c++; break; }
      for (const n of placed) {
        const dx = x - n.x;
        const dy = y - n.y;
        const t = Math.max(-n.half, Math.min(n.half, dx * n.ax + dy * n.ay));
        // other notes count double: two notes on top of each other can't be read
        if (Math.hypot(dx - t * n.ax, dy - t * n.ay) < 13) { c += 2; break; }
      }
      return c;
    };
    d.edges.forEach((e) => {
      const ek = key(e);
      if (!litEdges.has(ek)) return;
      const g = G[ek];
      const half = (e.label.length * 6.4) / 2;
      const rad = (g.tilt * Math.PI) / 180;
      const ax = Math.cos(rad);
      const ay = Math.sin(rad);
      // a spot's cost: how many points along the text (and just above and below it) hit something
      const cost = (x, y) => {
        let c = 0;
        for (let i = -4; i <= 4; i++) {
          const t = (i / 4) * half;
          for (const o of [-6, 0, 6]) c += hits(x + ax * t - ay * o, y + ay * t + ax * o);
        }
        return c;
      };
      // A note sits above its line ((sin, -cos) of the text's tilt). One of a pair of arrows keeps
      // its note on its own outer side: the way it was shifted.
      const out = e.shift ? [g.n[0] * Math.sign(e.shift), g.n[1] * Math.sign(e.shift)] : [ay, -ax];
      // Keep the first spot that covers nothing; if every spot covers something, the one that
      // covers least.
      let best = null;
      search: for (const u of [0.5, 0.4, 0.6, 0.3, 0.7, 0.22, 0.78, 0.15, 0.85]) {
        const [mx, my] = g.at(u);
        for (const sd of [11, 16, -11, 22, -17]) {
          const x = mx + out[0] * sd;
          const y = my + out[1] * sd;
          const c = cost(x, y);
          if (!best || c < best.c) best = { x, y, c };
          if (!c) break search;
        }
      }
      placed.push({ x: best.x, y: best.y, ax, ay, half });
      notes.push({ k: ek, label: e.label, x: best.x, y: best.y, tilt: g.tilt });
    });
  }

  // ---- camera frames: fit a set of arrows' pieces in view. Never zooms out past the whole
  // drawing, never shows past its edges.
  const frame = (edgeKeys) => {
    if (!ready || !edgeKeys?.size) return ID;
    let b = null;
    d.edges.forEach((e) => {
      if (!edgeKeys.has(key(e))) return;
      for (const r of [boxOf(e.from), e.to.startsWith("@") ? zoneBox[e.to] : boxOf(e.to)]) {
        b = b ? { x0: Math.min(b.x0, r.x0), y0: Math.min(b.y0, r.y0), x1: Math.max(b.x1, r.x1), y1: Math.max(b.y1, r.y1) } : r;
      }
    });
    const pad = compact ? 28 : 64;
    const max = compact ? 1.45 : 1.8;
    const s = Math.max(1, Math.min(max, W / (b.x1 - b.x0 + 2 * pad), H / (b.y1 - b.y0 + 2 * pad)));
    const x = Math.min(0, Math.max(W - W * s, W / 2 - ((b.x0 + b.x1) / 2) * s));
    const y = Math.min(0, Math.max(H - H * s, H / 2 - ((b.y0 + b.y1) / 2) * s));
    return { x, y, s };
  };
  const following = ready && !scrub && cam && !sel && step >= 0;
  const camF = following ? frame(wide ? litEdges : nowEdges) : ID;
  const lead = following && !wide ? CAM_LEAD : 0;

  // ---- the walk-through painter: called on every scroll frame, writes straight to the SVG
  const paint = (p) => {
    const g = geom.current;
    if (!g?.scrub) return;
    const { k: at, u } = g.locate(p);
    const v = {};
    if (at >= 0) {
      const cur = g.seq[at];
      for (let j = 0; j < at; j++) if (g.seq[j].jid === cur.jid) g.seq[j].edges.forEach((e) => { v[e] = 1; });
      const t = cur.camera ? clamp((u - 0.3) / 0.6) : clamp((u - 0.05) / 0.75);
      cur.edges.forEach((e) => { v[e] = Math.max(v[e] ?? 0, easeInOut(t)); });
    }
    // Only arrows whose fill changed are touched: every write repaints the drawing.
    for (const ek of g.keys) {
      const x = Math.round((v[ek] ?? 0) * 1000) / 1000;
      const ink = inkEls.current[ek];
      if (ink && inkWas.current[ek] !== x) {
        inkWas.current[ek] = x;
        ink.style.strokeDashoffset = String(1 - x);
        ink.style.opacity = x > 0 ? "1" : "0";
        const head = headEls.current[ek];
        if (head) head.style.opacity = x >= 0.98 ? "1" : "0";
      }
      const note = noteEls.current[ek];
      if (note) note.style.opacity = String(clamp((x - 0.35) / 0.4));
      const dot = dotEls.current[ek];
      if (dot) {
        if (ink && x > 0 && x < 0.98) {
          const pt = ink.getPointAtLength(ink.getTotalLength() * x);
          dot.setAttribute("cx", pt.x.toFixed(1));
          dot.setAttribute("cy", pt.y.toFixed(1));
          dot.style.opacity = "1";
        } else dot.style.opacity = "0";
      }
    }
    let f = ID;
    if (at >= 0) {
      f = mix(at > 0 ? g.frames[at - 1] : ID, g.frames[at], easeInOut(clamp(u / 0.35)));
      const out = clamp((p - (1 - OUTRO)) / OUTRO);
      if (out > 0) f = mix(g.frames[g.frames.length - 1], g.wide, easeInOut(out));
    }
    const t = camCss(f);
    if (camEl.current && t !== camWas.current) {
      camWas.current = t;
      camEl.current.style.transform = t;
    }
    // While scrolling, the drawing and its two SVG layers are kept as separate GPU layers, so a
    // new zoom or an arrow filling doesn't redraw everything each frame. Shortly after scrolling
    // stops they're let go and redrawn sharp at the zoom they ended on.
    const st = stage.current;
    if (st) {
      if (!st.hasAttribute("data-moving")) st.setAttribute("data-moving", "");
      clearTimeout(settle.current);
      settle.current = setTimeout(() => st.removeAttribute("data-moving"), 200);
    }
    stage.current?.toggleAttribute("data-szoom", f.s > 1.15);
    if (titleEl.current) {
      const o = clamp(1 - p / (INTRO * 0.8));
      titleEl.current.style.opacity = String(o);
      titleEl.current.style.visibility = o > 0 ? "visible" : "hidden";
    }
    painted.current = true;
  };
  const unpaint = () => {
    inkWas.current = {};
    camWas.current = "";
    clearTimeout(settle.current);
    stage.current?.removeAttribute("data-moving");
    for (const ek of Object.keys(inkEls.current)) {
      const ink = inkEls.current[ek];
      if (ink) { ink.style.strokeDashoffset = ""; ink.style.opacity = ""; }
      if (headEls.current[ek]) headEls.current[ek].style.opacity = "";
      if (noteEls.current[ek]) noteEls.current[ek].style.opacity = "";
      if (dotEls.current[ek]) dotEls.current[ek].style.opacity = "0";
    }
    stage.current?.removeAttribute("data-szoom");
    if (titleEl.current) { titleEl.current.style.opacity = ""; titleEl.current.style.visibility = ""; }
    painted.current = false;
  };

  // ---- scroll position through the walk-through, eased a touch so wheel steps don't jump
  const { scrollYProgress } = useScroll({ target: track, offset: ["start start", "end end"] });
  const prog = useSpring(scrollYProgress, { stiffness: 260, damping: 40, restDelta: 0.0005 });
  const onProgress = (p) => {
    if (!trackOn) return;
    // Hand over at the very end, but only take back after a clear scroll up (not a nudge), so a
    // journey started down here doesn't get cancelled by the page settling a few pixels.
    const isDone = doneRef.current ? p >= 0.97 : p >= 0.995;
    if (isDone && !doneRef.current) {
      // past it: hand over to the timed mode, showing what the walk-through ended on
      doneRef.current = true;
      setDone(true);
      if (pending.current) {
        start(pending.current);
        pending.current = null;
      } else {
        handedOver.current = true;
        setJid(lastJ.id);
        setStep(lastJ.steps.length - 1);
        setPlaying(false);
        setCam(!!lastJ.camera);
        setWide(true);
      }
    } else if (!isDone && doneRef.current) {
      doneRef.current = false;
      setDone(false);
      setSel(null);
      setPlaying(false);
      setCam(false);
    }
    const at = locate(p).k;
    if (at !== kRef.current) {
      kRef.current = at;
      setK(at);
      setSel(null); // scrolling on to another step closes a piece's card
    }
    paint(p);
  };
  useMotionValueEvent(prog, "change", onProgress);
  useEffect(() => {
    // land where the page already is (refresh, deep link), without easing in from the top
    const p = scrollYProgress.get();
    prog.jump(p);
    const id = requestAnimationFrame(() => onProgress(p));
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // After every render: hand the painter the current layout, and repaint (or clean up after it).
  useLayoutEffect(() => {
    geom.current = {
      scrub,
      seq,
      locate,
      keys: d.edges.map(key),
      frames: seq.map((s) => (s.camera ? frame(new Set(s.edges)) : ID)),
      wide: lastJ.camera ? frame(new Set(lastJ.steps.flatMap((s) => s.edges))) : ID,
    };
    if (scrub) paint(prog.get());
    else if (painted.current) unpaint();
  });

  // ---- the cue light on timed journeys runs along the arrows of the step that just lit
  const nowKey = scrub ? "" : [...nowEdges].join(",");
  useEffect(() => {
    if (reduced || !nowKey) return;
    if (handedOver.current) {
      handedOver.current = false;
      return;
    }
    const ids = nowKey.split(",");
    const t0 = performance.now() + lead;
    let raf = 0;
    const run = (now) => {
      const p = Math.max(0, Math.min(1, (now - t0) / 700));
      for (const id of ids) {
        const path = inkEls.current[id];
        const dot = dotEls.current[id];
        if (!path || !dot) continue;
        const pt = path.getPointAtLength(path.getTotalLength() * easeOut(p));
        dot.setAttribute("cx", pt.x.toFixed(1));
        dot.setAttribute("cy", pt.y.toFixed(1));
        dot.style.opacity = p > 0 && p < 1 ? "1" : "0";
      }
      if (p < 1) raf = requestAnimationFrame(run);
    };
    raf = requestAnimationFrame(run);
    return () => cancelAnimationFrame(raf);
  }, [nowKey, reduced, lead]);

  // ---- controls
  // Scroll the page to a point in the walk-through (0..1).
  const scrollToProgress = (p) => {
    const el = track.current;
    if (!el) return;
    const top = window.scrollY + el.getBoundingClientRect().top;
    window.scrollTo({ top: top + p * (el.offsetHeight - window.innerHeight), behavior: "smooth" });
  };
  const stepPoint = (i) => INTRO + (i + 0.97) * span; // a step, fully drawn
  // If the drawing isn't fully on screen, glide it into view first so the journey isn't missed.
  // Past the walk-through, that means its very end (anywhere higher would restart it).
  const bringIntoView = (then) => {
    const r = stage.current?.getBoundingClientRect();
    if (!r || (r.top >= 0 && r.bottom <= window.innerHeight)) return then();
    if (trackOn) {
      scrollToProgress(1);
      setTimeout(then, 500);
      return;
    }
    stage.current.scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" });
    if (reduced) then();
    else setTimeout(then, 450);
  };
  const choose = (id) => {
    play("tick");
    if (inTrack) {
      setSel(null);
      const first = seq.findIndex((s) => s.jid === id);
      if (first >= 0) return scrollToProgress(stepPoint(first));
      // a journey the walk-through doesn't cover: go past it, and it plays when we get there
      pending.current = id;
      scrollToProgress(1);
      return;
    }
    bringIntoView(() => start(id));
  };
  const goStep = (i) => {
    if (inTrack) {
      setSel(null);
      return scrollToProgress(stepPoint(seq.findIndex((s) => s.jid === shownJid && s.i === i)));
    }
    setSel(null);
    setPlaying(false);
    setCam(false);
    setStep(i);
  };
  const pick = (id) => {
    setPlaying(false);
    setCam(false);
    setSel((s) => (s === id ? null : id));
    play("tick");
  };
  const onKeyDown = (e) => {
    if (e.key === "Escape" && sel) {
      setSel(null);
      e.stopPropagation();
    }
  };
  const onSegKey = (e) => {
    const ids = d.journeys.map((x) => x.id);
    const i = ids.indexOf(shownJid);
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const next = ids[(to + ids.length) % ids.length];
    choose(next);
    e.currentTarget.parentElement.querySelector(`[data-id="${next}"]`)?.focus();
  };

  const selNode = sel ? nodes.find((n) => n.id === sel) : null;
  const zoomed = scrub ? undefined : camF.s > 1.15 ? "" : undefined;

  const map = (
    <div
      className="gt-sys"
      data-compact={compact ? "" : undefined}
      data-track={trackOn ? "" : undefined}
      onKeyDown={onKeyDown}
    >
      <div className="gt-sys-controls">
        <p className="gt-sys-heading">{d.heading}</p>
        <div className="gt-seg" role="group" aria-label="Play a journey">
          {d.journeys.map((j) => (
            <button
              key={j.id}
              type="button"
              data-id={j.id}
              aria-label={compact ? j.label : undefined}
              aria-pressed={!sel && j.id === shownJid && shownStep >= 0}
              onClick={() => choose(j.id)}
              onKeyDown={onSegKey}
            >
              {compact ? j.short : j.label}
            </button>
          ))}
        </div>
      </div>

      <div
        ref={stage}
        className="gt-sys-stage"
        data-lit={litEdges ? "" : undefined}
        data-cam={lead ? "" : undefined}
        data-scrub={scrub ? "" : undefined}
        data-zoom={zoomed}
      >
        <div ref={camEl} className="gt-sys-cam" style={scrub ? undefined : { transform: camCss(camF) }}>
          {ready && (
            <svg className="gt-sys-ink-layer" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
              {zones.map((z) => {
                const b = zoneBox[`@${z.id}`];
                return (
                  <rect
                    key={z.id}
                    className={`gt-sys-zone gt-sys-zone-${z.id}`}
                    data-on={litZones.has(`@${z.id}`) ? "" : undefined}
                    x={b.x0}
                    y={b.y0}
                    width={b.x1 - b.x0}
                    height={b.y1 - b.y0}
                  />
                );
              })}
              {d.edges.map((e) => {
                const ek = key(e);
                const g = G[ek];
                const on = litEdges?.has(ek);
                return (
                  <g key={ek} className="gt-sys-edge" data-on={on && !scrub ? "" : undefined} data-dim={litEdges && !on ? "" : undefined}>
                    <path className="gt-sys-line" d={g.path} />
                    <path className="gt-sys-head" d={g.head} />
                    <path ref={(el) => { inkEls.current[ek] = el; }} className="gt-sys-ink" d={g.path} pathLength="1" />
                    <path ref={(el) => { headEls.current[ek] = el; }} className="gt-sys-ink-head" d={g.head} />
                  </g>
                );
              })}
            </svg>
          )}
          {ready && zones.map((z) => {
            const b = zoneBox[`@${z.id}`];
            // Azure's name sits at its bottom right; our code's at the foot of its column
            const style = z.id === "code"
              ? { transform: `translate(${((b.x0 + b.x1) / 2).toFixed(1)}px, ${(b.y1 - 6).toFixed(1)}px) translate(-50%, -100%)`, width: b.x1 - b.x0 - 12 }
              : { transform: `translate(${(b.x1 - 12).toFixed(1)}px, ${(b.y1 - 8).toFixed(1)}px) translate(-100%, -100%)` };
            return (
              <p key={z.id} className={`gt-sys-zonelabel gt-sys-zonelabel-${z.id}`} data-on={litZones.has(`@${z.id}`) ? "" : undefined} style={style} aria-hidden="true">
                {compact ? z.short : z.label}
                {!compact && z.sub && <span className="gt-sys-zonesub">{z.sub}</span>}
              </p>
            );
          })}
          {nodes.map((n) => {
            const [x, y] = posOf[n.id] ?? [0, 0];
            const m = dims[n.id] ?? { w: 0, h: 0 };
            return (
              <button
                key={n.id}
                ref={(el) => { nodeEls.current[n.id] = el; }}
                type="button"
                className="gt-sys-node"
                data-sel={sel === n.id ? "" : undefined}
                data-dim={litEdges && !litNodes.has(n.id) ? "" : undefined}
                aria-pressed={sel === n.id}
                aria-label={`${n.name}: ${n.tech}`}
                style={{ transform: `translate(${(x - m.w / 2).toFixed(1)}px, ${(y - m.h / 2).toFixed(1)}px)`, opacity: ready && dims[n.id] ? undefined : 0 }}
                onClick={() => pick(n.id)}
              >
                <span className="gt-sys-icon" aria-hidden="true"><SysIcon name={n.icon} /></span>
                <span className="gt-sys-name" aria-hidden="true">{compact ? n.short : n.name}</span>
                {!compact && <span className="gt-sys-tech" aria-hidden="true">{n.tech}</span>}
              </button>
            );
          })}
          {ready && (
            <svg className="gt-sys-note-layer" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
              {notes.map((t) => (
                <text
                  key={t.k}
                  ref={(el) => { noteEls.current[t.k] = el; }}
                  className="gt-sys-label"
                  dominantBaseline="central"
                  transform={`translate(${t.x.toFixed(1)} ${t.y.toFixed(1)}) rotate(${t.tilt.toFixed(1)})`}
                >
                  {t.label}
                </text>
              ))}
              {!reduced && [...nowEdges].map((ek) => <circle key={ek} ref={(el) => { dotEls.current[ek] = el; }} className="gt-sys-dot" r={compact ? 3.5 : 4.5} cx={-20} cy={-20} />)}
            </svg>
          )}
        </div>
        {trackOn && (
          <div ref={titleEl} className="gt-sys-title" aria-hidden="true">
            <p>{d.heading}</p>
          </div>
        )}
      </div>

      <ul className="gt-sys-key">
        {zones.map((z) => (
          <li key={z.id}><span className={`gt-sys-swatch gt-sys-swatch-${z.id}`} aria-hidden="true" />{compact ? z.short : z.key}</li>
        ))}
        <li><span className="gt-sys-swatch gt-sys-swatch-out" aria-hidden="true" />{compact ? d.outsideShort : d.outsideKey}</li>
      </ul>

      <div className="gt-sys-panel" aria-live="polite">
        {selNode ? (
          <div className="gt-sys-card" key={selNode.id}>
            <p className="gt-dg-name">{selNode.name}</p>
            <p className="gt-dg-tech">{selNode.detail}</p>
            {selNode.was && <p className="gt-sys-was">Replaced {selNode.was}</p>}
            <p className="gt-dg-note">{selNode.does}</p>
            <button type="button" className="gt-sys-back" onClick={() => setSel(null)}>
              Back to the journey <span aria-hidden="true">(Esc)</span>
            </button>
          </div>
        ) : (
          <div className="gt-sys-now">
            <div className="gt-sys-dots" role="group" aria-label={`${journey.label}: steps`}>
              {journey.steps.map((s, i) => (
                <button
                  key={s.text}
                  type="button"
                  aria-label={`Step ${i + 1}: ${s.text}`}
                  aria-current={i === shownStep ? "step" : undefined}
                  data-done={i < shownStep ? "" : undefined}
                  onClick={() => goStep(i)}
                />
              ))}
            </div>
            {shownStep >= 0 ? (
              <>
                <p className="gt-sys-kicker">{journey.label}, step {shownStep + 1} of {last + 1}</p>
                <p className="gt-sys-caption" key={`${shownJid}-${shownStep}`}>{journey.steps[shownStep].text}</p>
              </>
            ) : (
              <p className="gt-sys-caption gt-sys-hint">{scrub ? d.scrollIntro : d.idle}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );

  // The track is always there (the scroll hook needs it); it only has length and a pin with motion.
  return (
    <div ref={track} className="gt-sys-track" style={trackOn ? { height: `${100 + TRACK}svh` } : undefined}>
      <div className={trackOn ? "gt-sys-pin" : undefined}>{map}</div>
    </div>
  );
}
