"use client";
import { useEffect, useRef } from "react";
import { m as motion, useTransform } from "framer-motion";
import Masks from "./Masks";

// Small set pieces for the intro: the ticket you tear at the door, the audience in front of you,
// and the dust drifting through the followspot.

// ---------- The ticket. Scrolling tears the stub off along the perforation.
export function Ticket({ progress, title, act, date }) {
  const stubX = useTransform(progress, [0, 0.015, 0.07, 1], [0, 0, 26, 26]);
  const stubY = useTransform(progress, [0, 0.015, 0.09, 1], [0, 0, 140, 140]);
  const stubR = useTransform(progress, [0, 0.015, 0.09, 1], [0, 0, 38, 38]);
  const stubO = useTransform(progress, [0, 0.06, 0.09, 1], [1, 1, 0, 0]);
  const mainY = useTransform(progress, [0, 0.015, 0.08, 1], [0, 0, -14, -14]);
  const mainO = useTransform(progress, [0, 0.05, 0.08, 1], [1, 1, 0, 0]);
  const hint = useTransform(progress, [0, 0.012, 1], [1, 0, 0]);
  return (
    <div className="gt-ticket-wrap" aria-hidden>
      <div className="gt-ticket">
        <motion.div className="gt-ticket-main" style={{ y: mainY, opacity: mainO }}>
          <span className="gt-kicker" style={{ color: "#6b5a4e" }}>Admit one</span>
          <span className="gt-display gt-ticket-title">{title}</span>
          <span className="gt-kicker" style={{ color: "#6b5a4e" }}>{act}</span>
          <span className="gt-kicker" style={{ color: "#6b5a4e" }}>{date}</span>
        </motion.div>
        <motion.div className="gt-ticket-stub" style={{ x: stubX, y: stubY, rotate: stubR, opacity: stubO }}>
          <Masks className="gt-masks-ticket" />
          <span className="gt-display">No. 001</span>
        </motion.div>
      </div>
      <motion.p className="gt-small gt-hint-text mt-3 text-center" style={{ opacity: hint }}>Scroll to tear your ticket</motion.p>
    </div>
  );
}

// ---------- The audience: two rows of head-and-shoulder silhouettes, generated once from a
// fixed seed so the server and client draw the same crowd.
function people() {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const rows = [
    { y: 64, scale: 0.72, gap: 92, jitter: 24 },
    { y: 100, scale: 1, gap: 120, jitter: 30 },
  ];
  const out = [];
  rows.forEach((row, r) => {
    for (let x = -40 + rnd() * 40; x < 1640; x += row.gap * (0.85 + rnd() * 0.3)) {
      const s = row.scale * (0.88 + rnd() * 0.24);
      out.push({ x: x + (rnd() - 0.5) * row.jitter, y: row.y + rnd() * 8, s, r, hair: rnd() > 0.55 });
    }
  });
  return out;
}
const CROWD = people();

export function Audience({ scale, y }) {
  return (
    <motion.div className="gt-audience" style={{ scale, y }} aria-hidden>
      <svg viewBox="0 0 1600 200" preserveAspectRatio="xMidYMax slice" width="100%" height="100%">
        <defs>
          <linearGradient id="gt-crowd-rim" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2a1d17" />
            <stop offset="0.25" stopColor="#0b0706" />
            <stop offset="1" stopColor="#050303" />
          </linearGradient>
        </defs>
        {CROWD.map((p, i) => (
          <g key={i} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${p.s.toFixed(3)})`}>
            <g fill="url(#gt-crowd-rim)">
              <path d="M-62 140 C-60 82 -40 62 0 60 C40 62 60 82 62 140 Z" />
              <ellipse cx="0" cy="22" rx={p.hair ? 27 : 23} ry={p.hair ? 31 : 28} />
            </g>
          </g>
        ))}
      </svg>
    </motion.div>
  );
}

// ---------- Dust in the followspot. A tiny canvas that only animates while the spot is on.
export function Dust({ active }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !active || navigator.webdriver || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const g = canvas.getContext("2d");
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const size = canvas.clientWidth;
    canvas.width = canvas.height = Math.round(size * dpr);
    g.scale(dpr, dpr);
    const R = size / 2;
    const motes = Array.from({ length: 46 }, () => ({
      x: Math.random() * size,
      y: Math.random() * size,
      r: 0.6 + Math.random() * 1.4,
      vx: (Math.random() - 0.5) * 0.12,
      vy: -0.05 - Math.random() * 0.12,
      tw: Math.random() * Math.PI * 2,
    }));
    let raf = 0;
    let last = performance.now();
    const frame = (now) => {
      const dt = Math.min(48, now - last) / 16.7;
      last = now;
      g.clearRect(0, 0, size, size);
      for (const m of motes) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.tw += 0.03 * dt;
        if (m.y < -4) { m.y = size + 4; m.x = Math.random() * size; }
        if (m.x < -4) m.x = size + 4;
        if (m.x > size + 4) m.x = -4;
        const edge = Math.max(0, 1 - Math.hypot(m.x - R, m.y - R) / R);
        const a = edge * (0.35 + 0.35 * Math.sin(m.tw));
        if (a <= 0.01) continue;
        g.fillStyle = `rgba(255, 238, 214, ${a.toFixed(3)})`;
        g.beginPath();
        g.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        g.fill();
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [active]);
  return <canvas ref={ref} className="gt-dust" aria-hidden />;
}
