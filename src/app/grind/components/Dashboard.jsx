"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, m as motion } from "framer-motion";
import { HIERARCHY, RESPONDED, metaFor, rankOf } from "../lib/status";
import { Chip, Search, Segmented } from "./Controls";
import { Pipeline } from "./Pipeline";
import { Heatmap } from "./Heatmap";
import { StatusMenu } from "./StatusMenu";
import { Ticker } from "./Ticker";
import { Kbd } from "./Kbd";
import { LogForm } from "./LogForm";
import { emptyDraft } from "../lib/logForm";

const btn = "h-10 rounded-lg border border-line px-4 text-sm text-muted transition-[color,border-color,transform] duration-150 hover:border-line-strong hover:text-fg active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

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

const enter = { type: "spring", stiffness: 500, damping: 40 };
const dateOf = (r) => r.dateApplied || r.created || "";
const ordered = (rows, sort) => rows.sort((a, b) => (sort === "stage" ? rankOf(a.status) - rankOf(b.status) : 0) || dateOf(b).localeCompare(dateOf(a)));

export function Dashboard({ rows, error, loading, onRetry, onStatusChange, saving, onLog, roles }) {
  const [picked, setPicked] = useState([]);
  const [sort, setSort] = useState("stage");
  const [limit, setLimit] = useState(25);
  const [query, setQuery] = useState("");
  const [logOpen, setLogOpen] = useState(false);
  const [draft, setDraft] = useState(emptyDraft);
  const [fresh, setFresh] = useState(null);
  const logBtn = useRef(null);
  const search = (v) => { setQuery(v); setLimit(25); };
  const toggle = (s) => { setPicked((p) => (p.includes(s) ? p.filter((x) => x !== s) : [...p, s])); setLimit(25); };
  const only = (s) => { setPicked(s ? [s] : []); setLimit(25); };

  const { counts, total, responded } = useMemo(() => {
    const counts = {};
    for (const r of rows || []) counts[r.status || "No status"] = (counts[r.status || "No status"] || 0) + 1;
    const total = rows?.length || 0;
    const responded = (rows || []).filter((r) => RESPONDED.has(r.status)).length;
    return { counts, total, responded };
  }, [rows]);

  const list = useMemo(() => {
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    const out = (rows || []).filter((r) => {
      if (picked.length && !picked.includes(r.status || "No status")) return false;
      if (!terms.length) return true;
      const hay = `${r.company} ${r.role} ${r.location}`.toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
    return ordered(out, sort);
  }, [rows, picked, sort, query]);
  const statusText = picked.length === 1 ? `with status ${metaFor(picked[0]).label}` : picked.length ? "with those statuses" : "";
  const extra = Object.keys(counts).filter((s) => !HIERARCHY.includes(s));

  const openLog = useCallback(() => {
    setLogOpen(true);
    const el = document.getElementById("applications");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (el && el.getBoundingClientRect().top > window.innerHeight * 0.6) el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }, []);
  const closeLog = useCallback(() => {
    setLogOpen(false);
    requestAnimationFrame(() => logBtn.current?.focus({ preventScroll: true }));
  }, []);

  // Show a row: clear whatever would hide it, then light it up for a moment.
  const reveal = useCallback((id, all = rows) => {
    const at = ordered([...(all || [])], sort).findIndex((r) => r.id === id);
    setPicked([]);
    setQuery("");
    setLimit((l) => Math.max(l, at + 1));
    setFresh({ id, at: Date.now() }); // a new object each time, so revealing the same row again restarts the glow
  }, [rows, sort]);
  useEffect(() => {
    if (!fresh) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() => document.querySelector(`[data-app="${CSS.escape(fresh.id)}"]`)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" }));
    const t = setTimeout(() => setFresh(null), 2400);
    return () => clearTimeout(t);
  }, [fresh]);

  const submitLog = useCallback(async (body) => {
    const row = await onLog(body);
    setDraft(emptyDraft());
    closeLog();
    reveal(row.id, [row, ...(rows || [])]);
  }, [onLog, reveal, rows, closeLog]);

  // N opens the form from anywhere on the board (not while typing).
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "n" || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target;
      if (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      e.preventDefault();
      openLog();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openLog]);

  return (
    <section id="applications" aria-labelledby="dash-h" className="mt-24 scroll-mt-[calc(var(--controls-h,0px)+16px)] border-t border-line pt-12">
      <div className="mb-8 flex flex-wrap items-end gap-4">
        <div>
          <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.12em] text-accent-2">{"// private · your account"}</p>
          <h2 id="dash-h" tabIndex={-1} className="outline-none text-[clamp(1.75rem,4vw,2.5rem)] font-semibold leading-[1.1] tracking-[-0.025em] text-fg">Your applications</h2>
        </div>
        <div className="ml-auto flex gap-2">
          <button type="button" onClick={onRetry} className={btn}>Refresh</button>
          <button ref={logBtn} type="button" aria-expanded={logOpen} onClick={() => (logOpen ? closeLog() : openLog())}
            className="group flex h-10 items-center gap-2 rounded-lg border border-accent-2/40 bg-accent-2/10 px-4 text-sm font-medium text-accent-2-200 transition-[background-color,transform] duration-150 hover:bg-accent-2/20 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
            <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
              className={`transition-transform duration-200 ease-out motion-reduce:transition-none ${logOpen ? "rotate-45" : "group-hover:rotate-90"}`}>
              <path d="M12 5v14M5 12h14" />
            </svg>
            Log application
            <span aria-hidden className="hidden md:inline-flex"><Kbd>n</Kbd></span>
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {logOpen && (
          <motion.div key="log" className="mb-12"
            initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0, transition: enter }}
            exit={{ opacity: 0, y: -6, transition: { duration: 0.14, ease: "easeIn" } }}>
            <LogForm draft={draft} setDraft={setDraft} roles={roles} apps={rows} onSubmit={submitLog} onClose={closeLog} onReveal={(id) => { closeLog(); reveal(id); }} />
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div layout="position" transition={enter}>

      {error && <p className="py-4 text-sm text-err-soft">Couldn&apos;t load applications: {error.replace(/\.$/, "")}. Refresh to try again.</p>}
      {loading && !rows && (
        <div aria-hidden className="grid gap-6">
          <div className="h-16 w-2/3 animate-pulse rounded-[10px] bg-panel motion-reduce:animate-none" />
          <div className="h-3 animate-pulse rounded-[4px] bg-panel motion-reduce:animate-none" />
          <div className="h-32 animate-pulse rounded-[10px] bg-panel motion-reduce:animate-none" />
        </div>
      )}
      {rows && total === 0 && <p className="py-4 text-sm text-muted">Nothing logged yet. Open a role above and choose Mark applied, or log one you found elsewhere with Log application.</p>}

      {rows && total > 0 && (
        <div className="grid gap-12">
          <dl className="flex flex-wrap gap-x-12 gap-y-6">
            <Stat label="applications" value={total} />
            <Stat label="response rate" value={total ? (responded / total) * 100 : 0} format={(v) => `${Math.round(v)}%`} sub={`${responded} heard back`} />
            <Stat label="interviewing" value={counts.Interviewing || 0} />
            <Stat label="offers" value={counts.Offer || 0} />
          </dl>

          <div>
            <h3 className="mb-4 text-sm font-semibold text-fg">Pipeline</h3>
            <Pipeline counts={counts} total={total} active={picked.length === 1 ? picked[0] : null} onSelect={only} />
          </div>

          <div>
            <h3 className="mb-4 text-sm font-semibold text-fg">Activity <span className="ml-2 font-mono text-xs font-normal text-muted">last 26 weeks</span></h3>
            <Heatmap rows={rows} />
          </div>

          <div>
            <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
              <h3 className="text-sm font-semibold text-fg">{picked.length === 1 ? metaFor(picked[0]).label : picked.length ? "Filtered applications" : "All applications"} <span className="ml-2 font-mono text-xs font-normal tabular-nums text-muted">{list.length}</span></h3>
              <div className="order-last basis-full md:order-none md:ml-auto md:max-w-xs md:basis-auto md:flex-1 [&>label]:basis-full">
                <Search id="app-search" label="Search your applications" placeholder="Search company, role or city" value={query} onChange={search} shortcut />
              </div>
              <div className="ml-auto md:ml-0">
                <Segmented id="appsort" label="Sort applications" value={sort} onChange={setSort}
                  options={[{ value: "stage", label: "By stage" }, { value: "newest", label: "Newest" }]} />
              </div>
            </div>
            <div className="mb-4 flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Filter by status">
              <Chip tone="private" active={!picked.length} onClick={() => only(null)} count={total}>All</Chip>
              {[...HIERARCHY, ...extra].map((s) => (
                <Chip key={s} tone="private" active={picked.includes(s)} count={counts[s] || 0} onClick={() => toggle(s)}>
                  <span aria-hidden className="mr-2 inline-block size-2 rounded-[2px] align-middle" style={{ background: metaFor(s).fill }} />
                  {metaFor(s).label}
                </Chip>
              ))}
            </div>
            <div className="rounded-[10px] border border-line">
              <div className="hidden grid-cols-[minmax(0,1.2fr)_minmax(0,1.6fr)_7rem_13rem] gap-4 rounded-t-[10px] border-b border-line bg-panel px-4 py-2 font-mono text-[11px] uppercase tracking-[0.08em] text-muted md:grid">
                <span>Company</span><span>Role</span><span>Applied</span><span className="text-right">Status</span>
              </div>
              <ul>
                {list.length === 0 && (
                  <li className="px-4 py-8 text-sm text-muted">
                    No applications {query.trim() && <>match &ldquo;<span className="text-fg">{query.trim()}</span>&rdquo; </>}{statusText}.{" "}
                    <button type="button" onClick={() => { only(null); setQuery(""); }} className="text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent">Show all</button>
                  </li>
                )}
                {list.slice(0, limit).map((a) => (
                  <motion.li key={a.id} data-app={a.id} transition={enter}
                    initial={a.id === fresh?.id ? { opacity: 0, y: -6 } : false} animate={{ opacity: 1, y: 0 }}
                    className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-b border-line px-4 py-3 transition-[background-color] duration-700 last:border-b-0 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.6fr)_7rem_13rem] ${a.id === fresh?.id ? "bg-accent-2/10" : ""}`}>
                    <span className="truncate text-sm font-semibold text-fg">
                      {a.link ? <a href={a.link} target="_blank" rel="noopener noreferrer" className="transition-[color] duration-150 hover:text-accent focus-visible:outline-2 focus-visible:outline-accent">{a.company}</a> : a.company}
                    </span>
                    <span className="order-3 col-span-2 truncate text-sm text-fg/60 md:order-none md:col-span-1">{a.role || "—"}</span>
                    <span className="order-4 col-span-2 font-mono text-xs tabular-nums text-muted md:order-none md:col-span-1">{a.dateApplied || "—"}</span>
                    <span className="flex justify-end md:order-none">
                      <StatusMenu value={a.status} disabled={saving[a.id]} onChange={(s) => onStatusChange(a, s)} />
                    </span>
                  </motion.li>
                ))}
              </ul>
            </div>
            {list.length > limit && (
              <button type="button" onClick={() => setLimit((l) => l + 50)} className="mt-4 h-10 font-mono text-xs text-muted transition-[color] duration-150 hover:text-accent focus-visible:outline-2 focus-visible:outline-accent">
                Show {Math.min(50, list.length - limit)} more · {list.length - limit} left
              </button>
            )}
          </div>
        </div>
      )}
      </motion.div>
    </section>
  );
}
