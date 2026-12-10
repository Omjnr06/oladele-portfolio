"use client";
// The charts half of the Applications page. Loaded on its own (next/dynamic) so recharts never
// ships with the board. Every chart animates once, when it first scrolls into view.
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, m as motion } from "framer-motion";
import { Area, AreaChart, Cell, Line, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useReducedMotion } from "framer-motion";
import { HIERARCHY, metaFor } from "../lib/status";
import { appliedKey, breakdown, funnel, inDay, inWeek, lastDays, quiet, regionOf, sourceOf, streak, timing, trackOf, weekly, withStatus } from "../lib/insights";
import { Segmented } from "./Controls";
import { Heatmap } from "./Heatmap";
import { Ticker } from "./Ticker";
import { Card } from "./Card";

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const AXIS = { fill: "var(--color-muted)", fontSize: 11, fontFamily: "var(--font-mono)" };

function useSeen() {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);
  return [ref, seen];
}

function Tip({ children }) {
  return <div className="rounded-md border border-line-strong bg-panel-2 px-2 py-1 text-xs text-fg shadow-[0_8px_24px_-4px_rgb(0_0_0/.5)]">{children}</div>;
}

// ---- Where things stand: the ring draws itself clockwise from 12 o'clock, the count ticks up.
function StatusDonut({ counts, total, picked, onPick }) {
  const reduce = useReducedMotion();
  const [ref, seen] = useSeen();
  const order = [...HIERARCHY, ...Object.keys(counts).filter((s) => !HIERARCHY.includes(s))];
  const data = order.filter((s) => counts[s]).map((s) => ({ s, n: counts[s] }));
  return (
    <div ref={ref} className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
      <div className="relative size-48 shrink-0" role="img" aria-label={data.map((d) => `${metaFor(d.s).label} ${d.n}`).join(", ")}>
        {seen && (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={data} dataKey="n" nameKey="s" innerRadius="72%" outerRadius="100%" startAngle={90} endAngle={-270}
                stroke="var(--color-ink)" strokeWidth={2} isAnimationActive={!reduce} animationBegin={0} animationDuration={1100} animationEasing="ease-out"
                onClick={(d) => onPick(picked === d.s ? null : d.s)} className="cursor-pointer">
                {data.map((d) => (
                  <Cell key={d.s} fill={metaFor(d.s).fill} style={{ opacity: picked && picked !== d.s ? 0.25 : 1, transition: "opacity 150ms" }} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
        )}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-semibold leading-none tracking-[-0.025em] text-fg">
            {seen ? <Ticker from={0} value={picked ? counts[picked] || 0 : total} /> : 0}
          </span>
          <span className="mt-1 font-mono text-[11px] text-muted">{picked ? metaFor(picked).label.toLowerCase() : "applications"}</span>
        </div>
      </div>
      <ul className="grid w-full gap-1">
        {order.filter((s) => counts[s] || HIERARCHY.includes(s)).map((s) => {
          const n = counts[s] || 0;
          const on = picked === s;
          return (
            <li key={s}>
              <button type="button" aria-pressed={on} disabled={!n} onClick={() => onPick(on ? null : s)}
                className={`flex h-10 w-full items-center gap-3 rounded-md px-2 text-left text-sm transition-[background-color,opacity] duration-150 hover:bg-bright/[0.04] disabled:cursor-default disabled:opacity-40 ${focusRing} ${on ? "bg-accent-2/10" : ""} ${picked && !on ? "opacity-60" : ""}`}>
                <span aria-hidden className="size-2.5 shrink-0 rounded-[3px]" style={{ background: metaFor(s).fill }} />
                <span className="flex-1 truncate text-fg/85">{metaFor(s).label}</span>
                <span className="font-mono text-xs tabular-nums text-fg">{n}</span>
                <span className="w-10 text-right font-mono text-[11px] tabular-nums text-muted">{total ? Math.round((n / total) * 100) : 0}%</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ---- Pace: applications per week, with the trailing 4-week average as a quiet line.
function Pace({ rows, now, week, onWeek }) {
  const reduce = useReducedMotion();
  const [ref, seen] = useSeen();
  const w = useMemo(() => weekly(rows, now, 26), [rows, now]);
  const diff = w.thisWeek - w.average;
  const avg = Math.round(w.average * 10) / 10;
  return (
    <div ref={ref}>
      <p className="mb-4 text-sm text-fg/80">
        <span className="text-2xl font-semibold tabular-nums text-fg">{w.thisWeek}</span> this week
        <span className="ml-2 text-muted">
          {w.average ? `${diff >= 0 ? "up" : "down"} from your ${avg}/week average` : "your first week of data"}
        </span>
      </p>
      <div className="h-44">
        {seen && (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={w.weeks} margin={{ top: 4, right: 4, bottom: 0, left: -24 }} className="cursor-pointer"
              onClick={(st) => {
                // recharts hands over the hovered label; the index can be null on click
                const i = st?.activeTooltipIndex ?? st?.activeIndex;
                const wk = w.weeks.find((x) => x.label === st?.activeLabel) ?? (i == null || i === "" ? null : w.weeks[Number(i)]);
                if (wk) onWeek(week === wk.start ? null : wk);
              }}>
              <defs>
                <linearGradient id="pace-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-accent-2)" stopOpacity={0.28} />
                  <stop offset="100%" stopColor="var(--color-accent-2)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: "var(--color-line)" }} interval="preserveStartEnd" minTickGap={32} />
              <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} width={48} />
              <Tooltip cursor={{ stroke: "var(--color-line-strong)" }} content={({ active, payload }) => active && payload?.length ? (
                <Tip><span className="font-semibold tabular-nums">{payload[0].payload.n}</span> applied <span className="text-muted">· week of {payload[0].payload.label}</span>{payload[0].payload.n > 0 && <span className="block text-muted">Click to see them</span>}</Tip>
              ) : null} />
              <Area type="monotone" dataKey="n" stroke="var(--color-accent-2-400)" strokeWidth={2} fill="url(#pace-fill)"
                isAnimationActive={!reduce} animationDuration={900} animationEasing="ease-out" activeDot={{ r: 4, stroke: "var(--color-ink)", strokeWidth: 2 }} />
              {week && <ReferenceLine x={w.weeks.find((x) => x.start === week)?.label} stroke="var(--color-accent)" strokeWidth={2} />}
              <Line type="monotone" dataKey="avg" stroke="var(--color-muted)" strokeWidth={1} dot={false} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
      <p className="mt-2 flex items-center gap-4 font-mono text-[11px] text-muted">
        <span className="flex items-center gap-2"><span aria-hidden className="h-0.5 w-4 rounded bg-accent-2-400" />per week</span>
        <span className="flex items-center gap-2"><span aria-hidden className="h-px w-4 bg-muted" />4-week average</span>
      </p>
    </div>
  );
}

// ---- Drill-down: the applications behind a donut slice or a week, in place of the other chart.
function DrillList({ title, items, onClose, onReveal }) {
  const close = useRef(null);
  useEffect(() => { close.current?.focus({ preventScroll: true }); }, []);
  return (
    <div className="flex h-full flex-col">
      <div className="mb-3 flex items-center gap-3">
        <h3 className="min-w-0 flex-1 truncate text-sm font-semibold text-fg">{title}</h3>
        <button ref={close} type="button" onClick={onClose} aria-label="Close and go back to the chart"
          className={`flex size-10 shrink-0 items-center justify-center rounded-md text-muted transition-[background-color,color,transform] duration-150 hover:bg-bright/[0.06] hover:text-fg active:scale-[0.97] ${focusRing}`}>
          <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>
      </div>
      {items.length ? (
        <ul className="max-h-[17rem] divide-y divide-line overflow-y-auto overscroll-contain rounded-[10px] border border-line paper:bg-[#fffdf8]">
          {items.map((a) => (
            <li key={a.id}>
              <button type="button" onClick={() => onReveal(a.id)} title="Show it in your list below"
                className={`flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left transition-[background-color] duration-150 hover:bg-bright/[0.04] ${focusRing}`}>
                <span aria-hidden className="size-2 shrink-0 rounded-[2px]" style={{ background: metaFor(a.status).fill }} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-fg">{a.company}</span>
                  <span className="block truncate text-xs text-muted">{a.role || "No role"}</span>
                </span>
                <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted">{appliedKey(a) || ""}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">Nothing here.</p>
      )}
    </div>
  );
}

const fade = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.2, ease: "easeOut" } },
  exit: { opacity: 0, transition: { duration: 0.14, ease: "easeIn" } },
};

/** Donut and pace side by side, the year's activity under them. Picking a status swaps the pace chart
 *  for those applications; picking a week or a day swaps the donut for that week's or day's.
 *  ✕, Escape, or picking it again goes back. */
function Overview({ rows, now, counts, total, act, onReveal }) {
  const [drill, setDrill] = useState(null); // { kind: "status", status } | { kind: "week", start, label } | { kind: "day", k, label }
  const status = drill?.kind === "status" ? drill.status : null;
  const week = drill?.kind === "week" ? drill : null;
  const day = drill?.kind === "day" ? drill : null;
  const back = () => setDrill(null);

  useEffect(() => {
    if (!drill) return;
    const onKey = (e) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      setDrill(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drill]);

  const weekItems = useMemo(() => (week ? inWeek(rows, week.start) : []), [rows, week]);
  const statusItems = useMemo(() => (status ? withStatus(rows, status) : []), [rows, status]);
  const dayItems = useMemo(() => (day ? inDay(rows, day.k) : []), [rows, day]);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-10">
    <div className="grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="min-h-64">
        <AnimatePresence mode="wait" initial={false}>
          {week ? (
            <motion.div key={`week-${week.start}`} {...fade} className="h-full">
              <DrillList title={`Week of ${week.label} · ${weekItems.length} applied`} items={weekItems} onClose={back} onReveal={onReveal} />
            </motion.div>
          ) : day ? (
            <motion.div key={`day-${day.k}`} {...fade} className="h-full">
              <DrillList title={`${day.label} · ${dayItems.length} applied`} items={dayItems} onClose={back} onReveal={onReveal} />
            </motion.div>
          ) : (
            <motion.div key="donut" {...fade}>
              <StatusDonut counts={counts} total={total} picked={status}
                onPick={(s) => setDrill(s ? { kind: "status", status: s } : null)} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className="min-h-64">
        <AnimatePresence mode="wait" initial={false}>
          {status ? (
            <motion.div key={`status-${status}`} {...fade} className="h-full">
              <DrillList title={`${metaFor(status).label} · ${statusItems.length}`} items={statusItems} onClose={back} onReveal={onReveal} />
            </motion.div>
          ) : (
            <motion.div key="pace" {...fade}>
              <Pace rows={rows} now={now} week={week?.start}
                onWeek={(wk) => setDrill(wk ? { kind: "week", start: wk.start, label: wk.label } : null)} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
      <section aria-labelledby="ins-activity" className="border-t border-line pt-6">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <h3 id="ins-activity" className="text-sm font-semibold text-fg">Activity · last 12 months</h3>
          <p className="flex flex-wrap gap-x-4 font-mono text-xs text-muted">
            <span><span className="text-fg tabular-nums">{act.week}</span> this week</span>
            <span><span className="text-fg tabular-nums">{act.thirty}</span> in 30 days</span>
            <span><span className="text-fg tabular-nums">{act.streak}</span>-day streak</span>
          </p>
        </div>
        <Heatmap rows={rows} weeks={52} cell="fit" stats={false} picked={day?.k}
          onPick={(d) => setDrill(d ? { kind: "day", k: d.k, label: d.label } : null)} />
      </section>
    </div>
  );
}

// ---- Funnel: how many make it to each step, and the step-to-step odds.
const FUNNEL_FILL = ["var(--color-accent-2-900)", "var(--color-accent-2-700)", "var(--color-accent-2-400)", "var(--color-accent-2-200)"];
function Funnel({ rows, reject }) {
  const [ref, seen] = useSeen();
  const steps = funnel(rows);
  const odds = steps[2].n ? Math.max(1, Math.round(steps[0].n / steps[2].n)) : null;
  return (
    <div ref={ref}>
      <ol className="grid gap-3">
        {steps.map((s, i) => (
          <li key={s.label} className="grid grid-cols-[7rem_minmax(0,1fr)_5rem] items-center gap-3 text-sm">
            <span className="text-fg/80">{s.label}</span>
            <span className="h-6 overflow-hidden rounded-[4px] bg-bright/[0.04]">
              <span className="block h-full origin-left rounded-[4px] transition-transform duration-700 ease-out motion-reduce:transition-none"
                style={{ width: `${Math.max(s.ofAll * 100, s.n ? 2 : 0)}%`, background: FUNNEL_FILL[i], transform: `scaleX(${seen ? 1 : 0})`, transitionDelay: `${i * 80}ms` }} />
            </span>
            <span className="text-right font-mono text-xs tabular-nums text-fg">{s.n}
              {i > 0 && <span className="ml-1 text-muted">{Math.round(s.fromPrev * 100)}%</span>}
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-sm text-muted">
        {odds ? <>About <span className="text-fg">1 in {odds}</span> applications turns into an interview.</> : "No interviews yet. They'll show here as they come."}
      </p>
      {reject !== null && <p className="mt-2 text-sm text-muted">Rejections usually land <span className="text-fg">{Math.round(reject)} days</span> after you apply.</p>}
    </div>
  );
}

// ---- What's working: interview rate by source, role type or region.
const DIMS = { source: ["Source", sourceOf], track: ["Role type", trackOf], region: ["Region", regionOf] };
function Working({ rows }) {
  const [dim, setDim] = useState("source");
  const [ref, seen] = useSeen();
  const groups = useMemo(() => breakdown(rows, DIMS[dim][1]), [rows, dim]);
  const max = Math.max(1, ...groups.map((g) => g.n));
  const best = groups.filter((g) => g.n >= 5).sort((a, b) => b.rate - a.rate)[0];
  return (
    <div ref={ref}>
      <div className="mb-4">
        <Segmented id="working" label="Group by" value={dim} onChange={setDim} wrap
          options={Object.entries(DIMS).map(([value, [label]]) => ({ value, label }))} />
      </div>
      <ul className="grid gap-3">
        {groups.map((g, i) => (
          <li key={g.key} className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)_6.5rem] items-center gap-3 text-sm">
            <span className="truncate text-fg/85">{g.key}</span>
            <span className="relative h-2 overflow-hidden rounded-full bg-bright/[0.05]">
              <span className="absolute inset-y-0 left-0 origin-left rounded-full bg-accent-2-700 transition-transform duration-700 ease-out motion-reduce:transition-none"
                style={{ width: `${(g.n / max) * 100}%`, transform: `scaleX(${seen ? 1 : 0})`, transitionDelay: `${i * 60}ms` }} />
              <span className="absolute inset-y-0 left-0 origin-left rounded-full bg-accent-2-300 transition-transform duration-700 ease-out motion-reduce:transition-none"
                style={{ width: `${(g.interviewed / max) * 100}%`, transform: `scaleX(${seen ? 1 : 0})`, transitionDelay: `${i * 60 + 200}ms` }} />
            </span>
            <span className="text-right font-mono text-xs tabular-nums text-fg">{g.n}
              <span className="ml-2 text-muted">{Math.round(g.rate * 100)}%</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-muted">
        <span className="flex items-center gap-2"><span aria-hidden className="size-2 rounded-full bg-accent-2-700" />applied</span>
        <span className="flex items-center gap-2"><span aria-hidden className="size-2 rounded-full bg-accent-2-300" />got an interview</span>
        <span>% = interview rate</span>
      </p>
      {best && best.rate > 0 && <p className="mt-2 text-sm text-muted"><span className="text-fg">{best.key}</span> interviews best, at {Math.round(best.rate * 100)}%.</p>}
    </div>
  );
}

// ---- Gone quiet: still "Applied" after 30 days. Something to act on, not just look at.
function Quiet({ rows, now, onStatusChange }) {
  const list = useMemo(() => quiet(rows, now), [rows, now]);
  if (!list.length) return <p className="text-sm text-muted">Nothing has gone quiet. Every application is under 30 days old or has moved on.</p>;
  return (
    <div>
      <p className="mb-4 text-sm text-muted"><span className="text-fg">{list.length}</span> still waiting after 30+ days. Mark the dead ones so your numbers stay honest.</p>
      <ul className="max-h-[22rem] divide-y divide-line overflow-y-auto overscroll-contain rounded-[10px] border border-line paper:bg-[#fffdf8]">
        {list.map((a) => (
          <li key={a.id} className="flex items-center gap-3 px-4 py-2">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-fg">{a.company}</span>
              <span className="block truncate font-mono text-[11px] text-muted">{a.waited} days · {a.role || "no role"}</span>
            </span>
            {a.link && (
              <a href={a.link} target="_blank" rel="noopener noreferrer" className={`flex h-10 items-center rounded-md px-2 text-sm text-muted transition-[color] duration-150 hover:text-accent ${focusRing}`}>Follow up</a>
            )}
            <button type="button" onClick={() => onStatusChange(a, "Rejected")}
              className={`h-10 rounded-md border border-line px-3 text-sm text-fg/80 transition-[border-color,color,transform] duration-150 hover:border-line-strong hover:text-fg active:scale-[0.97] ${focusRing}`}>
              Mark rejected
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Stat({ label, value, format, sub }) {
  return (
    <div>
      <dt className="font-mono text-xs text-muted">{label}</dt>
      <dd className="mt-1 text-4xl font-semibold leading-none tracking-[-0.025em] text-fg">
        <Ticker value={value} format={format} />
        {sub && <span className="ml-2 align-middle font-mono text-xs font-normal tracking-normal text-muted">{sub}</span>}
      </dd>
    </div>
  );
}

const VIEWS = [
  { id: "overview", label: "Overview" },
  { id: "funnel", label: "Funnel" },
  { id: "working", label: "What's working" },
  { id: "quiet", label: "Gone quiet" },
];
const spring = { type: "spring", stiffness: 550, damping: 38, mass: 0.8 };

// One card, four views. Switching remounts the view, so its chart draws in again.
function Switcher({ view, setView, quietCount, children }) {
  return (
    <div role="tablist" aria-label="Insights" className="-mx-1 flex gap-1 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {VIEWS.map((v, i) => {
        const on = v.id === view;
        return (
          <button key={v.id} type="button" role="tab" id={`ins-tab-${v.id}`} aria-selected={on} aria-controls="ins-panel" tabIndex={on ? 0 : -1}
            onClick={() => setView(v.id)}
            onKeyDown={(e) => {
              if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
              const next = VIEWS[(i + (e.key === "ArrowRight" ? 1 : VIEWS.length - 1)) % VIEWS.length];
              setView(next.id);
              document.getElementById(`ins-tab-${next.id}`)?.focus();
            }}
            className={`relative flex h-8 shrink-0 items-center gap-2 rounded-md px-3 text-sm font-medium transition-[color,transform] duration-150 active:scale-[0.97] ${focusRing} ${on ? "text-ink" : "text-muted hover:text-fg"}`}>
            {on && <motion.span layoutId="ins-tab" className="absolute inset-0 rounded-md bg-accent" transition={spring} />}
            <span className="relative">{v.label}</span>
            {v.id === "quiet" && quietCount > 0 && (
              <span className={`relative rounded-full px-1.5 font-mono text-[11px] tabular-nums ${on ? "bg-ink/15 text-ink" : "bg-accent-2/15 text-accent-2-300"}`}>{quietCount}</span>
            )}
          </button>
        );
      })}
      {children}
    </div>
  );
}

export default function Insights({ rows, events, counts, total, responded, onReveal, onStatusChange }) {
  const [now] = useState(() => Date.now());
  const [view, setView] = useState("overview");
  const t = useMemo(() => timing(rows, events || []), [rows, events]);
  const quietCount = useMemo(() => quiet(rows, now).length, [rows, now]);
  const act = useMemo(() => ({ week: weekly(rows, now, 1).thisWeek, thirty: lastDays(rows, now, 30), streak: streak(rows, now) }), [rows, now]);

  // 1-4 switch views (not while typing).
  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || !/^[1-4]$/.test(e.key)) return;
      if (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      setView(VIEWS[Number(e.key) - 1].id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <Card bodyClass="px-4 py-6 md:px-6">
        <dl className="grid grid-cols-2 gap-x-8 gap-y-6 sm:grid-cols-3 lg:grid-cols-5">
          <Stat label="applications" value={total} />
          <Stat label="response rate" value={total ? (responded / total) * 100 : 0} format={(v) => `${Math.round(v)}%`} sub={`${responded} heard back`} />
          <Stat label="interviewing" value={counts.Interviewing || 0} />
          <Stat label="offers" value={counts.Offer || 0} />
          <Stat label="hear back in" value={t.replyN >= 3 ? t.reply : 0} format={(v) => (t.replyN >= 3 ? `${Math.round(v)}d` : `${Math.round(v)}`)} sub={t.replyN >= 3 ? "median" : null} />
        </dl>
      </Card>

      <Card paper="graph" aside={<Switcher view={view} setView={setView} quietCount={quietCount} />} className="[&>header]:h-auto [&>header]:min-h-14 [&>header]:py-2 [&>header>div]:ml-0 [&>header>div]:w-full">
        <div id="ins-panel" role="tabpanel" aria-labelledby={`ins-tab-${view}`} className="md:min-h-72">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={view} initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.18, ease: "easeOut" } }}
              exit={{ opacity: 0, transition: { duration: 0.12, ease: "easeIn" } }}>
              {view === "overview" && <Overview rows={rows} now={now} counts={counts} total={total} act={act} onReveal={onReveal} />}
              {view === "funnel" && <div className="max-w-2xl"><Funnel rows={rows} reject={t.rejectN >= 3 ? t.reject : null} /></div>}
              {view === "working" && <div className="max-w-2xl"><Working rows={rows} /></div>}
              {view === "quiet" && <Quiet rows={rows} now={now} onStatusChange={onStatusChange} />}
            </motion.div>
          </AnimatePresence>
        </div>
      </Card>

    </div>
  );
}
