"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence, m as motion } from "framer-motion";
import { HIERARCHY, RESPONDED, metaFor, rankOf } from "../lib/status";
import { Chip, Search, Segmented } from "./Controls";
import { StatusMenu } from "./StatusMenu";
import { Kbd } from "./Kbd";
import { LogForm, focusRing } from "./LogForm";
import { EditPanel } from "./EditPanel";
import { Card } from "./Card";
import { emptyDraft } from "../lib/logForm";
import { buildIndex } from "../lib/autofill";
import { changesFrom, rebase } from "../lib/editForm";

const btn = "h-10 rounded-lg border border-line px-4 text-sm text-muted transition-[color,border-color,transform] duration-150 hover:border-line-strong hover:text-fg active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

// recharts lives only in this chunk, so it never loads with the board.
const Insights = dynamic(() => import("./Insights"), {
  ssr: false,
  loading: () => (
    <div aria-hidden className="grid gap-16">
      <div className="h-16 w-2/3 animate-pulse rounded-[10px] bg-panel motion-reduce:animate-none" />
      <div className="grid gap-16 lg:grid-cols-[5fr_7fr]">
        <div className="h-48 animate-pulse rounded-[10px] bg-panel motion-reduce:animate-none" />
        <div className="h-48 animate-pulse rounded-[10px] bg-panel motion-reduce:animate-none" />
      </div>
    </div>
  ),
});

const enter = { type: "spring", stiffness: 500, damping: 40 };

// Opens like a board row (grid-rows 0fr -> 1fr). The panel mounts on open and unmounts once closed,
// so a long list doesn't carry a form for every row.
function Expand({ open, children }) {
  const [shown, setShown] = useState(open);
  const [was, setWas] = useState(open);
  if (open !== was) {
    setWas(open);
    if (open) setShown(true);
  }
  return (
    <div inert={!open} onTransitionEnd={(e) => e.target === e.currentTarget && !open && setShown(false)}
      className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out-soft motion-reduce:transition-none ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
      <div className="min-h-0 overflow-hidden">{shown && children}</div>
    </div>
  );
}
const dateOf = (r) => r.dateApplied || r.created || "";
const ordered = (rows, sort) => rows.sort((a, b) => (sort === "stage" ? rankOf(a.status) - rankOf(b.status) : 0) || dateOf(b).localeCompare(dateOf(a)));

export function Dashboard({ rows, events, error, loading, onRetry, onStatusChange, saving, onLog, onEdit, onRemove, roles, show }) {
  const [picked, setPicked] = useState([]);
  const [sort, setSort] = useState("stage");
  const [limit, setLimit] = useState(25);
  const [query, setQuery] = useState("");
  const [logOpen, setLogOpen] = useState(show === "log");
  const [draft, setDraft] = useState(emptyDraft);
  const [fresh, setFresh] = useState(null);
  const [open, setOpen] = useState(null); // the application being edited
  const [drafts, setDrafts] = useState({}); // id -> { base, draft }: kept while closed, until saved or cancelled
  const index = useMemo(() => buildIndex(roles || [], rows || []), [roles, rows]);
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

  // Show a row: clear whatever would hide it, then light it up for a moment (and open it to edit).
  const reveal = useCallback((id, all = rows, { edit = false } = {}) => {
    if (edit) setOpen(id);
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

  const editRow = useCallback((id) => reveal(id, rows, { edit: true }), [reveal, rows]);
  const toggleEdit = (id) => setOpen((o) => (o === id ? null : id));
  const closeEdit = (id) => {
    setOpen(null);
    requestAnimationFrame(() => document.querySelector(`[data-edit="${CSS.escape(id)}"]`)?.focus({ preventScroll: true }));
  };
  const dropDraft = (id) => setDrafts((ds) => { const n = { ...ds }; delete n[id]; return n; });
  const draftSetter = (row) => (fn) =>
    setDrafts((ds) => ({ ...ds, [row.id]: { base: row, draft: typeof fn === "function" ? fn(rebase(ds[row.id], row)) : fn } }));
  const saveEdit = async (row, patch) => {
    await onEdit(row, patch); // throws back to the panel, which shows the problem
    dropDraft(row.id);
    closeEdit(row.id);
  };
  const cancelEdit = (id) => { dropDraft(id); closeEdit(id); };
  const removeFromEdit = (row) => { dropDraft(row.id); setOpen(null); onRemove(row); };

  const submitLog = useCallback(async (body) => {
    const row = await onLog(body);
    setDraft(emptyDraft());
    closeLog();
    reveal(row.id, [row, ...(rows || [])]);
  }, [onLog, reveal, rows, closeLog]);

  // Arriving from the board: ?log opens the form (initial state above), ?show=<id> lights up that application.
  const arrived = useRef(false);
  useEffect(() => {
    if (arrived.current || !show || show === "log" || !rows) return;
    if (!rows.some((r) => r.id === show)) return;
    const f = requestAnimationFrame(() => { arrived.current = true; reveal(show, rows, { edit: true }); });
    return () => cancelAnimationFrame(f);
  }, [show, rows, reveal]);

  // N opens the form from anywhere on the page (not while typing).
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
    <section id="applications" aria-labelledby="dash-h">
      <div className="mb-8 flex flex-wrap items-end gap-4">
        <div>
          <h1 id="dash-h" tabIndex={-1} className="outline-none text-[clamp(2.5rem,6vw,4rem)] font-semibold leading-[1.05] tracking-[-0.035em] text-fg">Your applications</h1>
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          <button type="button" onClick={onRetry} className={btn}>Refresh</button>
          {total > 0 && <a href="/api/grind/applications/export" download className={`flex items-center ${btn}`}>Export CSV</a>}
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
            <LogForm draft={draft} setDraft={setDraft} roles={roles} apps={rows} onSubmit={submitLog} onClose={closeLog} onReveal={(id) => { closeLog(); reveal(id, rows, { edit: true }); }} />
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
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
          <Insights rows={rows} events={events} counts={counts} total={total} responded={responded}
            onReveal={editRow} onStatusChange={onStatusChange} />

          <Card title={<>{picked.length === 1 ? metaFor(picked[0]).label : picked.length ? "Filtered applications" : "All applications"} <span className="ml-2 tabular-nums text-fg/70">{list.length}</span></>} bodyClass="p-4 md:p-6">
            <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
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
            <div className="rounded-[6px] border border-line paper:bg-[#fffdf8]">
              <div className="hidden grid-cols-[minmax(0,1.2fr)_minmax(0,1.6fr)_7rem_15rem] gap-4 rounded-t-[10px] border-b border-line bg-panel px-4 py-2 font-mono text-[11px] uppercase tracking-[0.08em] text-muted md:grid">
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
                    className={`border-b border-line transition-[background-color] duration-700 last:border-b-0 ${a.id === fresh?.id ? "bg-accent-2/10" : ""}`}>
                    <div className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-3 pl-4 pr-2 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.6fr)_7rem_15rem] ${open === a.id ? "bg-bright/[0.025]" : ""}`}>
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="truncate text-sm font-semibold text-fg">
                          {a.link ? <a href={a.link} target="_blank" rel="noopener noreferrer" className="transition-[color] duration-150 hover:text-accent focus-visible:outline-2 focus-visible:outline-accent">{a.company}</a> : a.company}
                        </span>
                        {open !== a.id && drafts[a.id] && Object.keys(changesFrom(rebase(drafts[a.id], a), a)).length > 0 && (
                          <span className="shrink-0 rounded border border-accent-2/40 px-1 font-mono text-[11px] leading-4 text-accent-2-300">unsaved</span>
                        )}
                      </span>
                      <span className="order-3 col-span-2 truncate text-sm text-fg/60 md:order-none md:col-span-1">{a.role || "—"}</span>
                      <span className="order-4 col-span-2 font-mono text-xs tabular-nums text-muted md:order-none md:col-span-1">{a.dateApplied || "—"}</span>
                      <span className="flex items-center justify-end gap-2 md:order-none">
                        <StatusMenu value={a.status} disabled={saving[a.id]} onChange={(s) => onStatusChange(a, s)} />
                        <button type="button" data-edit={a.id} aria-expanded={open === a.id} aria-label={`Edit ${a.company}${a.role ? `, ${a.role}` : ""}`}
                          onClick={() => toggleEdit(a.id)}
                          className={`flex h-8 shrink-0 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-[color,background-color,border-color,transform] duration-150 active:scale-[0.97] ${open === a.id ? "border-accent/50 bg-accent/10 text-accent" : "border-line text-muted hover:border-line-strong hover:text-fg"} ${focusRing}`}>
                          <svg aria-hidden width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
                          Edit
                        </button>
                      </span>
                    </div>
                    <Expand open={open === a.id}>
                      <EditPanel row={a} events={events} index={index} draft={rebase(drafts[a.id], a)} setDraft={draftSetter(a)}
                        onSave={saveEdit} onCancel={() => cancelEdit(a.id)} onClose={() => closeEdit(a.id)}
                        onRemove={removeFromEdit} onReveal={editRow} />
                    </Expand>
                  </motion.li>
                ))}
              </ul>
            </div>
            {list.length > limit && (
              <button type="button" onClick={() => setLimit((l) => l + 50)} className="mt-4 h-10 font-mono text-xs text-muted transition-[color] duration-150 hover:text-accent focus-visible:outline-2 focus-visible:outline-accent">
                Show {Math.min(50, list.length - limit)} more · {list.length - limit} left
              </button>
            )}
          </Card>
        </div>
      )}
      </motion.div>
    </section>
  );
}
