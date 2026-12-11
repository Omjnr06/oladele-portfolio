"use client";
import { useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { REGIONS } from "../lib/normalize";
import { hydrateRows } from "../lib/rows";
import { DEFAULTS, FOR_YOU, PICK_TRACKS_EVENT, ago, filterRoles, groupByCompany, groupByFreshness, seasonOptions, toQuery } from "../lib/filters";
import { BOARD_TRACKS, livePicks } from "@/lib/grind/fields";
import { TrackPicker } from "./TrackPicker";
import { urlKey } from "@/lib/grind/keys";
import { Chip, Search, Segmented, Select } from "./Controls";
import { CompanyList, FreshList } from "./RoleList";
import { Ticker } from "./Ticker";
import { Kbd } from "./Kbd";
import { ACTIVE } from "../lib/status";
import { addFromRole, listApplications, removeApplication, saveTracks } from "../lib/applications";
import { Toast } from "./Toast";
import { LiveDot } from "./LiveDot";
import { track } from "@/lib/track";

const VISIT_LAST = "grind_visit_last";
const VISIT_PREV = "grind_visit_prev";
const SESSION_GAP = 30 * 6e4;

const BOARD = "/grind/board";
const FILTER_KEYS = ["track", "top", "region", "season", "age", "q", "view", "hide"];

export default function GrindBoard({ feed, account, settings = null, home: homeAtLoad = "all", initial, pickTracks = false }) {
  const signedIn = !!account;
  const router = useRouter();
  const { generatedAt, error: feedError } = feed;
  const roles = useMemo(() => hydrateRows(feed.rows), [feed.rows]);
  const genTs = generatedAt ? Date.parse(generatedAt) : roles.reduce((m, r) => Math.max(m, r.seen), 0);

  const [f, setF] = useState({ ...DEFAULTS, ...initial });
  const [now, setNow] = useState(genTs);
  const [since, setSince] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [applied, setApplied] = useState({ rows: null, error: null, loading: false });
  const [appliedMap, setAppliedMap] = useState(() => new Map());
  const [toast, setToast] = useState(null);
  // Their saved settings and the tracks "For you" shows. home = the track when the URL names none.
  const [saved, setSaved] = useState(settings);
  const [picks, setPicks] = useState(() => livePicks(settings?.tracks));
  const [home, setHome] = useState(homeAtLoad);
  // "first" the first time they open the board signed in; "edit" from the account menu (?pick=tracks).
  const [picker, setPicker] = useState(() => (!account || !settings ? null : !settings.onboarded_at ? "first" : pickTracks ? "edit" : null));
  const searchRef = useRef(null);
  useEffect(() => {
    if (!account || !settings) return;
    const open = () => { setPicker("edit"); window.scrollTo({ top: 0, behavior: "smooth" }); };
    window.addEventListener(PICK_TRACKS_EVENT, open);
    return () => window.removeEventListener(PICK_TRACKS_EVENT, open);
  }, [account, settings]);
  const barRef = useRef(null);
  const wrapRef = useRef(null);
  const mapRef = useRef(appliedMap);
  mapRef.current = appliedMap;

  const q = useDeferredValue(f.q);
  const set = useCallback((patch) => setF((s) => ({ ...s, ...patch })), []);
  const showToast = useCallback((t) => setToast({ key: Date.now(), ...t }), []);
  const dismiss = useCallback(() => setToast(null), []);

  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 60_000);
    try {
      const last = Number(localStorage.getItem(VISIT_LAST)) || 0;
      let prev = Number(localStorage.getItem(VISIT_PREV)) || 0;
      if (last && Date.now() - last > SESSION_GAP) { prev = last; localStorage.setItem(VISIT_PREV, String(prev)); }
      localStorage.setItem(VISIT_LAST, String(Date.now()));
      if (prev) setSince(prev);
    } catch {}
    return () => clearInterval(t);
  }, []);

  // Keep an open tab current: re-fetch the server data every 5 min while visible,
  // and right away when you come back to the tab (at most once a minute).
  useEffect(() => {
    let last = Date.now();
    const refresh = () => {
      if (document.visibilityState !== "visible" || Date.now() - last < 60_000) return;
      last = Date.now();
      router.refresh();
    };
    const t = setInterval(refresh, 5 * 60_000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [router]);

  // Mirror the filters into the URL. Only the filter params are ours: anything else (?theme=...)
  // is kept, and nothing is written when they already match, so this never races a navigation.
  useEffect(() => {
    const t = setTimeout(() => {
      if (window.location.pathname !== BOARD) return;
      const want = new URLSearchParams(toQuery({ ...f, q }, home).slice(1));
      const next = new URLSearchParams(window.location.search);
      for (const k of FILTER_KEYS) next.delete(k);
      next.delete("pick"); // the account menu's "Your tracks" link has done its job once the card is open
      for (const [k, v] of want) next.set(k, v);
      const qs = next.toString().replaceAll("%2C", ",");
      if (qs === window.location.search.slice(1).replaceAll("%2C", ",")) return;
      window.history.replaceState(null, "", `${BOARD}${qs ? `?${qs}` : ""}`);
    }, 0);
    return () => clearTimeout(t);
  }, [f, q, home]);

  useLayoutEffect(() => {
    const el = barRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => wrapRef.current?.style.setProperty("--controls-h", `${el.offsetHeight}px`));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const loadApplied = useCallback(async () => {
    setApplied((a) => ({ ...a, loading: true, error: null }));
    try {
      const rows = await listApplications();
      setApplied({ rows, error: null, loading: false });
      setAppliedMap((old) => {
        const m = new Map();
        for (const r of rows) if (r.link) m.set(urlKey(r.link), { id: r.id, status: r.status, dateApplied: r.dateApplied });
        for (const [k, v] of old) if (v.pending) m.set(k, v);
        return m;
      });
    } catch (e) {
      setApplied((a) => ({ ...a, loading: false, error: e.message }));
    }
  }, []);

  useEffect(() => { if (signedIn) loadApplied(); }, [signedIn, loadApplied]);

  const isApplied = useCallback((r) => appliedMap.has(urlKey(r.url)), [appliedMap]);
  const appliedFor = useCallback((r) => appliedMap.get(urlKey(r.url)) || null, [appliedMap]);

  const unmark = useCallback(async (r, entry) => {
    const k = urlKey(r.url);
    setAppliedMap((m) => { const n = new Map(m); n.delete(k); return n; });
    setApplied((a) => ({ ...a, rows: a.rows?.filter((x) => x.id !== entry.id) ?? a.rows }));
    try {
      await removeApplication(entry.id);
      showToast({ msg: `Unmarked ${r.company}.` });
    } catch (e) {
      setAppliedMap((m) => new Map(m).set(k, entry));
      showToast({ msg: `Couldn't unmark ${r.company}${e.message ? ` (${e.message})` : ""}. Try again.`, error: true });
    }
  }, [showToast]);

  const mark = useCallback(async (r) => {
    const k = urlKey(r.url);
    if (mapRef.current.has(k)) return;
    setAppliedMap((m) => new Map(m).set(k, { pending: true, status: "Applied" }));
    try {
      const row = await addFromRole(r);
      if (row.already) {
        await loadApplied();
        showToast({ msg: `You were already tracking ${r.company}.` });
        return;
      }
      const entry = { id: row.id, status: row.status, dateApplied: row.dateApplied };
      setAppliedMap((m) => new Map(m).set(k, entry));
      setApplied((a) => ({ ...a, rows: a.rows ? [row, ...a.rows] : a.rows }));
      showToast({ msg: `Marked ${r.company} as applied.`, action: { label: "Undo", run: () => unmark(r, entry) } });
    } catch (e) {
      setAppliedMap((m) => { const n = new Map(m); n.delete(k); return n; });
      showToast({ msg: `Couldn't save ${r.company}${e.message ? ` (${e.message})` : ""}. Try again.`, error: true });
    }
  }, [showToast, unmark, loadApplied]);

  const onUndo = useCallback((r) => {
    const entry = mapRef.current.get(urlKey(r.url));
    if (entry?.id) unmark(r, entry);
  }, [unmark]);

  const onToggle = useCallback((id) => setOpenId((cur) => (cur === id ? null : id)), []);

  const activeApps = useMemo(() => (applied.rows || []).filter((r) => ACTIVE.has(r.status)).length, [applied.rows]);

  const copyLink = useCallback(async (r) => {
    try { await navigator.clipboard.writeText(r.url); showToast({ msg: `Copied the ${r.company} posting link.` }); }
    catch { showToast({ msg: "Your browser blocked clipboard access. Open the posting and copy its URL instead.", error: true }); }
  }, [showToast]);

  const live = useMemo(() => ({ ...f, q }), [f, q]);
  const run = useCallback((over) => filterRoles(roles, { ...live, ...over }, { now, since, isApplied, picks }), [roles, live, now, since, isApplied, picks]);
  const filtered = useMemo(() => run({}), [run]);
  const trackCounts = useMemo(() => {
    const base = run({ track: "all" });
    const out = { all: base.length, [FOR_YOU]: 0 };
    for (const t of BOARD_TRACKS) out[t.id] = 0;
    for (const r of base) {
      if (r.track in out) out[r.track]++;
      if (picks.includes(r.track)) out[FOR_YOU]++;
    }
    return out;
  }, [run, picks]);
  const trackOptions = [
    ...(picks.length ? [{ value: FOR_YOU, label: "For you", count: trackCounts[FOR_YOU] }] : []),
    { value: "all", label: "All", count: trackCounts.all },
    ...BOARD_TRACKS.map((t) => ({ value: t.id, label: t.short, count: trackCounts[t.id] })),
  ];

  const pickSave = useCallback(async (tracks) => {
    try {
      const s = await saveTracks(saved, tracks);
      setSaved(s);
      setPicks(livePicks(s.tracks));
      setHome(FOR_YOU);
      set({ track: FOR_YOU });
      setPicker(null);
      showToast({ msg: "Saved. Your board now opens on For you." });
      return true;
    } catch (e) {
      showToast({ msg: `Couldn't save your tracks${e.message ? ` (${e.message})` : ""}. Try again.`, error: true });
      return false;
    }
  }, [saved, set, showToast]);
  const pickDismiss = useCallback(async () => {
    if (picker !== "first") { setPicker(null); return true; }
    try {
      // Saving what they have (nothing) marks the question as answered, so it doesn't come back.
      setSaved(await saveTracks(saved, saved?.tracks || []));
      setPicker(null);
      return true;
    } catch (e) {
      showToast({ msg: `Couldn't save that${e.message ? ` (${e.message})` : ""}. Try again.`, error: true });
      return false;
    }
  }, [picker, saved, showToast]);
  const regionCounts = useMemo(() => {
    const m = Object.fromEntries(REGIONS.map((g) => [g, 0]));
    for (const r of run({ regions: [] })) for (const g of r.regions) m[g]++;
    return m;
  }, [run]);
  const seasons = useMemo(() => seasonOptions(roles), [roles]);
  const newCount = useMemo(() => (since ? roles.filter((r) => r.seen > since).length : 0), [roles, since]);
  const groups = useMemo(() => (f.view === "company" ? groupByCompany(filtered) : groupByFreshness(filtered, now)), [filtered, f.view, now]);
  const roleById = useMemo(() => new Map(roles.map((r) => [r.id, r])), [roles]);

  const dirty = toQuery({ ...DEFAULTS, ...f, q, view: "fresh" }, home) !== "";
  const toggleRegion = (g) => set({ regions: f.regions.includes(g) ? f.regions.filter((x) => x !== g) : [...f.regions, g] });

  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target.tagName;
      const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
      if (e.key === "/" && !typing) {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
        return;
      }
      if (typing) { if (e.key === "Escape") e.target.blur(); return; }
      if (e.target.closest?.("[role=listbox]")) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const rows = [...document.querySelectorAll("[data-nav]")].filter((el) => el.offsetParent !== null);
      const i = rows.indexOf(document.activeElement);
      if (e.key === "j" || e.key === "k") {
        e.preventDefault();
        const next = rows[i < 0 ? 0 : Math.min(rows.length - 1, Math.max(0, i + (e.key === "j" ? 1 : -1)))];
        next?.focus();
        next?.scrollIntoView({ block: "nearest" });
      } else if (e.key === "Escape") {
        setOpenId(null);
      } else if ((e.key === "m" || e.key === "n") && signedIn) {
        e.preventDefault();
        router.push(e.key === "n" ? "/grind/applications?log" : "/grind/applications");
      } else if (e.key === "o" || e.key === "c" || (e.key === "a" && signedIn)) {
        const id = e.target.closest?.("li")?.querySelector("[data-row]")?.dataset.row;
        const r = id && roleById.get(id);
        if (!r) return;
        e.preventDefault();
        if (e.key === "o") {
          track("grind_click", "apply_opened");
          window.open(r.url, "_blank", "noopener,noreferrer");
        }
        else if (e.key === "c") copyLink(r);
        else mark(r);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [signedIn, roleById, mark, copyLink, router]);

  // Rows say their track when the list mixes tracks.
  const showTrack = f.track === "all" || (f.track === FOR_YOU && picks.length > 1);
  const ctx = { now, since, signedIn, openId, onToggle, onMark: mark, onUndo, onCopy: copyLink, appliedFor, showTrack };
  const isLive = genTs && now - genTs < 45 * 6e4;

  return (
        <div ref={wrapRef}>
          <header className="mb-8 grid gap-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
            <div>
              <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.12em] text-accent">{"// grind · live pipeline feed"}</p>
              <h1 className="text-[clamp(2.5rem,6vw,4rem)] font-semibold leading-[1.05] tracking-[-0.035em]">Open roles</h1>
              <p className="mt-4 max-w-[62ch] text-base leading-relaxed text-fg/70">
                {roles.length.toLocaleString()} internship and new-grad roles across the US, Canada and the UK, pulled from 7 public trackers every 15 minutes and deduplicated.
                Newest first; companies with a flood of postings fold up so everyone else stays visible.
              </p>
            </div>
            <div className="flex flex-col gap-2 font-mono text-xs text-muted md:items-end">
              <span className="flex items-center gap-2"><LiveDot live={isLive} />updated {genTs ? `${ago(genTs, now)} ago` : "unknown"}</span>
              {newCount > 0 && f.age !== "new" && (
                <button type="button" onClick={() => set({ age: "new" })}
                  className="h-8 rounded-full border border-accent/40 px-3 text-accent transition-[background-color,transform] duration-150 hover:bg-accent/10 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
                  {newCount} new since your last visit
                </button>
              )}
            </div>
          </header>

          {picker && (
            <TrackPicker key={picker} first={picker === "first"} picked={picker === "edit" ? picks : []}
              onSave={pickSave} onDismiss={pickDismiss} />
          )}

          <div ref={barRef} className="sticky top-0 z-20 md:pill:top-19 -mx-4 border-b border-line bg-ink/85 px-4 py-3 backdrop-blur-md md:-mx-8 md:px-8">
            <div className="flex flex-wrap items-center gap-2">
              {/* Up to 7 options: on narrow screens the row scrolls sideways rather than wrapping. */}
              <div className="max-w-full overflow-x-auto scrollbar-hide">
                <Segmented id="track" label="Track" value={f.track} onChange={(v) => set({ track: v })} options={trackOptions} />
              </div>
              {/* Search and My applications wrap as one group, so neither is ever stranded on a line alone. */}
              <div className="flex min-w-[min(100%,26rem)] flex-1 items-center gap-2">
                <Search ref={searchRef} value={f.q} onChange={(v) => set({ q: v })} shortcut />
                {signedIn && (
                  <Link href="/grind/applications"
                    className="flex h-10 shrink-0 items-center gap-2 rounded-lg border border-accent-2/40 bg-accent-2/10 px-3 text-sm font-medium text-accent-2-200 transition-[background-color,transform] duration-150 hover:bg-accent-2/20 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
                    My applications
                    {applied.rows && <span className="font-mono text-[11px] tabular-nums text-accent-2-300">{activeApps} active</span>}
                    <span aria-hidden className="hidden md:inline-flex"><Kbd>m</Kbd></span>
                  </Link>
                )}
              </div>
            </div>
            {/* Sideways scroll on narrow screens; the fade hints there are more chips past the edge. */}
            <div className="mt-2 flex items-center gap-2 overflow-x-auto pr-8 scrollbar-hide [mask-image:linear-gradient(to_right,black_calc(100%-32px),transparent)]">
              <div className="shrink-0">
                <Segmented id="view" label="Group by" value={f.view} onChange={(v) => set({ view: v })}
                  options={[{ value: "fresh", label: "Freshness" }, { value: "company", label: "Company" }]} />
              </div>
              <Select label="Posted" value={f.age} onChange={(v) => set({ age: v })}
                options={[{ value: "all", label: "Any time" }, { value: "today", label: "Today" }, { value: "week", label: "This week" }, { value: "month", label: "This month" }, ...(since ? [{ value: "new", label: "Since last visit" }] : [])]} />
              <Select label="Term" value={f.season} onChange={(v) => set({ season: v })}
                options={[{ value: "all", label: "Any term" }, ...seasons]} />
              <Chip active={f.top} onClick={() => set({ top: !f.top })}>Top companies</Chip>
              {signedIn && <Chip tone="private" active={f.hideApplied} onClick={() => set({ hideApplied: !f.hideApplied })}>Hide applied</Chip>}
              <span aria-hidden className="mx-1 h-6 w-px shrink-0 bg-line" />
              {REGIONS.filter((g) => regionCounts[g] || f.regions.includes(g)).map((g) => (
                <Chip key={g} active={f.regions.includes(g)} count={regionCounts[g]} onClick={() => toggleRegion(g)}>{g}</Chip>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-4 py-4 font-mono text-xs text-muted">
            <span><span className="text-fg"><Ticker value={filtered.length} /></span> roles</span>
            {dirty && (
              <button type="button" onClick={() => setF({ ...DEFAULTS, track: home, view: f.view })}
                className="h-8 rounded-md px-2 transition-[color] duration-150 hover:text-accent focus-visible:outline-2 focus-visible:outline-accent">
                Clear filters
              </button>
            )}
            <span className="ml-auto hidden items-center gap-4 lg:flex" aria-label="Keyboard shortcuts">
              <span><Kbd>/</Kbd> search</span>
              <span><Kbd>j</Kbd><Kbd>k</Kbd> move</span>
              <span><Kbd>↵</Kbd> expand</span>
              <span><Kbd>o</Kbd> open</span>
              <span><Kbd>c</Kbd> copy link</span>
              {signedIn && <span><Kbd>a</Kbd> mark applied</span>}
              {signedIn && <span><Kbd>m</Kbd> my applications</span>}
              {signedIn && <span><Kbd>n</Kbd> log application</span>}
            </span>
          </div>

          {feedError ? (
            <div className="py-24">
              <p className="text-base text-fg">The pipeline feed didn&apos;t load: {feedError}.</p>
              <p className="mt-2 text-sm text-muted">GitHub may be rate-limiting or the feed is mid-publish. It usually clears within a minute.</p>
              <button type="button" onClick={() => router.refresh()} className="mt-6 h-10 rounded-lg bg-accent px-4 text-sm font-medium text-ink transition-[filter,transform] duration-150 hover:brightness-110 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
                Try again
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-24">
              <p className="text-base text-fg">No roles match these filters.</p>
              <p className="mt-2 text-sm text-muted">Try another region or term, or widen the posted window.</p>
              <button type="button" onClick={() => setF({ ...DEFAULTS, track: home, view: f.view })} className="mt-6 h-10 rounded-lg border border-line px-4 text-sm text-fg transition-[border-color,transform] duration-150 hover:border-line-strong active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
                Clear filters
              </button>
            </div>
          ) : f.view === "company" ? (
            <CompanyList key={toQuery(live, home)} groups={groups} ctx={ctx} />
          ) : (
            <FreshList key={toQuery(live, home)} groups={groups} ctx={ctx} />
          )}

        <Toast toast={toast} onDismiss={dismiss} />
        </div>
  );
}
