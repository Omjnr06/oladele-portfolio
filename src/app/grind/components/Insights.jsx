"use client";
// The charts half of the Applications page. Loaded on its own (next/dynamic) so recharts never
// ships with the board. Every chart animates once, when it first scrolls into view.
import { useEffect, useMemo, useRef, useState } from "react";
import { Area, AreaChart, Bar, BarChart, Cell, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useReducedMotion } from "framer-motion";
import { HIERARCHY, metaFor } from "../lib/status";
import { breakdown, funnel, quiet, regionOf, sourceOf, timing, trackOf, weekdays, weekly } from "../lib/insights";
import { Segmented } from "./Controls";
import { Heatmap } from "./Heatmap";
import { Ticker } from "./Ticker";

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

function Panel({ title, note, children, className = "" }) {
  return (
    <section className={`min-w-0 ${className}`}>
      <h3 className="mb-4 text-sm font-semibold text-fg">{title}{note && <span className="ml-2 font-mono text-xs font-normal text-muted">{note}</span>}</h3>
      {children}
    </section>
  );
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
            {seen ? <Ticker value={picked ? counts[picked] || 0 : total} /> : 0}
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
function Pace({ rows, now }) {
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
            <AreaChart data={w.weeks} margin={{ top: 4, right: 4, bottom: 0, left: -24 }}>
              <defs>
                <linearGradient id="pace-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-accent-2)" stopOpacity={0.28} />
                  <stop offset="100%" stopColor="var(--color-accent-2)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: "var(--color-line)" }} interval="preserveStartEnd" minTickGap={32} />
              <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} width={48} />
              <Tooltip cursor={{ stroke: "var(--color-line-strong)" }} content={({ active, payload }) => active && payload?.length ? (
                <Tip><span className="font-semibold tabular-nums">{payload[0].payload.n}</span> applied <span className="text-muted">· week of {payload[0].payload.label}</span></Tip>
              ) : null} />
              <Area type="monotone" dataKey="n" stroke="var(--color-accent-2-400)" strokeWidth={2} fill="url(#pace-fill)"
                isAnimationActive={!reduce} animationDuration={900} animationEasing="ease-out" activeDot={{ r: 4, stroke: "var(--color-ink)", strokeWidth: 2 }} />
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

// ---- Funnel: how many make it to each step, and the step-to-step odds.
const FUNNEL_FILL = ["var(--color-accent-2-900)", "var(--color-accent-2-700)", "var(--color-accent-2-400)", "var(--color-accent-2-200)"];
function Funnel({ rows }) {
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

// ---- When you apply: Monday to Sunday.
const FULL_DAY = { Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday", Fri: "Friday", Sat: "Saturday", Sun: "Sunday" };
function Weekdays({ rows }) {
  const reduce = useReducedMotion();
  const [ref, seen] = useSeen();
  const data = useMemo(() => weekdays(rows), [rows]);
  const top = data.reduce((a, b) => (b.n > a.n ? b : a), data[0]);
  return (
    <div ref={ref}>
      <div className="h-36">
        {seen && (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 4, right: 0, bottom: 0, left: -24 }} barCategoryGap={6}>
              <XAxis dataKey="day" tick={AXIS} tickLine={false} axisLine={{ stroke: "var(--color-line)" }} />
              <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} width={48} />
              <Tooltip cursor={{ fill: "color-mix(in srgb, var(--color-bright) 4%, transparent)" }} content={({ active, payload }) => active && payload?.length ? (
                <Tip><span className="font-semibold tabular-nums">{payload[0].payload.n}</span> on {payload[0].payload.day}s</Tip>
              ) : null} />
              <Bar dataKey="n" radius={[4, 4, 0, 0]} isAnimationActive={!reduce} animationDuration={700} animationEasing="ease-out">
                {data.map((d) => <Cell key={d.day} fill={d === top && d.n ? "var(--color-accent-2-400)" : "var(--color-accent-2-700)"} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
      {top?.n > 0 && <p className="mt-2 text-sm text-muted">You apply most on <span className="text-fg">{FULL_DAY[top.day]}s</span>.</p>}
    </div>
  );
}

// ---- Gone quiet: still "Applied" after 30 days. Something to act on, not just look at.
function Quiet({ rows, now, onStatusChange }) {
  const list = useMemo(() => quiet(rows, now), [rows, now]);
  const [more, setMore] = useState(false);
  if (!list.length) return <p className="text-sm text-muted">Nothing has gone quiet. Every application is under 30 days old or has moved on.</p>;
  return (
    <div>
      <p className="mb-4 text-sm text-muted"><span className="text-fg">{list.length}</span> still waiting after 30+ days. Mark the dead ones so your numbers stay honest.</p>
      <ul className="divide-y divide-line rounded-[10px] border border-line">
        {list.slice(0, more ? 30 : 5).map((a) => (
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
      {list.length > 5 && (
        <button type="button" onClick={() => setMore((m) => !m)} className={`mt-2 h-10 font-mono text-xs text-muted transition-[color] duration-150 hover:text-accent ${focusRing}`}>
          {more ? "Show fewer" : `Show ${Math.min(25, list.length - 5)} more`}
        </button>
      )}
    </div>
  );
}

function Stat({ label, value, format, sub }) {
  return (
    <div>
      <dt className="font-mono text-xs text-muted">{label}</dt>
      <dd className="mt-1 text-4xl font-semibold leading-none tracking-[-0.025em] text-fg">
        {value === null ? <span className="text-fg/30">—</span> : <Ticker value={value} format={format} />}
        {sub && <span className="ml-2 align-middle font-mono text-xs font-normal tracking-normal text-muted">{sub}</span>}
      </dd>
    </div>
  );
}

export default function Insights({ rows, events, counts, total, responded, picked, onPick, onStatusChange }) {
  const [now] = useState(() => Date.now());
  const t = useMemo(() => timing(rows, events || []), [rows, events]);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-16">
      <dl className="grid grid-cols-2 gap-x-12 gap-y-6 md:flex md:flex-wrap">
        <Stat label="applications" value={total} />
        <Stat label="response rate" value={total ? (responded / total) * 100 : 0} format={(v) => `${Math.round(v)}%`} sub={`${responded} heard back`} />
        <Stat label="interviewing" value={counts.Interviewing || 0} />
        <Stat label="offers" value={counts.Offer || 0} />
        <Stat label="hear back in" value={t.replyN >= 3 ? t.reply : null} format={(v) => `${Math.round(v)}d`} sub={t.replyN >= 3 ? "median" : "needs a few replies"} />
      </dl>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Panel title="Where things stand"><StatusDonut counts={counts} total={total} picked={picked} onPick={onPick} /></Panel>
        <Panel title="Pace" note="last 26 weeks"><Pace rows={rows} now={now} /></Panel>
      </div>

      <Panel title="Activity" note="last 12 months"><Heatmap rows={rows} weeks={52} cell={14} /></Panel>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-16 lg:grid-cols-2">
        <Panel title="Funnel"><Funnel rows={rows} /></Panel>
        <Panel title="What's working"><Working rows={rows} /></Panel>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-16 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <Panel title="Gone quiet"><Quiet rows={rows} now={now} onStatusChange={onStatusChange} /></Panel>
        <Panel title="When you apply">
          <Weekdays rows={rows} />
          {t.rejectN >= 3 && <p className="mt-4 text-sm text-muted">Rejections usually land <span className="text-fg">{Math.round(t.reject)} days</span> after you apply.</p>}
        </Panel>
      </div>
    </div>
  );
}
