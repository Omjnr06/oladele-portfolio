"use client";
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { REGIONS } from "@/app/grind/lib/normalize";
import { hydrateRows } from "@/app/grind/lib/rows";
import { DEFAULTS, ago, filterRoles, seasonOptions } from "@/app/grind/lib/filters";
import { urlKey } from "@/lib/grind/keys";
import { addApplication, addFromRole, listApplications, removeApplication, restoreApplication, setApplicationStatus, updateApplication } from "@/app/grind/lib/applications";
import { changesFrom, draftFromRow } from "@/app/grind/lib/editForm";
import { emptyDraft } from "@/app/grind/lib/logForm";
import { authClient } from "@/lib/grind/auth-client";
import { useRouter } from "next/navigation";
import { ACTIVE } from "@/app/grind/lib/status";
import WinIcon from "../icons";
import DetailsList from "./DetailsList";
import GrindApplications from "./GrindApplications";
import GrindLogDialog from "./GrindLogDialog";
import GrindDeleteDialog from "./GrindDeleteDialog";
import { track } from "@/lib/track";
import { BOARD_TRACKS } from "@/lib/grind/fields";
import "./apps.css";
import "./list.css";
import "./taskmgr.css";
import "./grind.css";

const PAGE = 150;
const VISIT_LAST = "grind_visit_last";
const VISIT_PREV = "grind_visit_prev";
const SESSION_GAP = 30 * 6e4;

const compare = {
  company: (a, b) => a.company.localeCompare(b.company),
  title: (a, b) => a.title.localeCompare(b.title),
  location: (a, b) => a.location.localeCompare(b.location),
  season: (a, b) => a.season.localeCompare(b.season),
  seen: (a, b) => a.seen - b.seen,
};

const getFeed = () =>
  fetch("/api/grind/feed", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
    .then((j) => ({ loading: false, error: j.error, roles: hydrateRows(j.rows), owner: j.owner, signedIn: !!j.signedIn, generatedAt: j.generatedAt }))
    .catch((e) => ({ loading: false, error: e.message, roles: [], owner: false, signedIn: false, generatedAt: null }));

function useFeed() {
  const [state, setState] = useState({ loading: true, error: null, roles: [], owner: false, signedIn: false, generatedAt: null });
  useEffect(() => {
    let on = true;
    getFeed().then((s) => on && setState(s));
    return () => {
      on = false;
    };
  }, []);
  const reload = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: null }));
    getFeed().then(setState);
  }, []);
  return { ...state, reload };
}

function useApplications(signedIn) {
  const [state, setState] = useState({ rows: null, error: null, loading: false });
  const load = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: null }));
    listApplications()
      .then((rows) => setState({ rows, error: null, loading: false }))
      .catch((e) => setState((s) => ({ ...s, loading: false, error: e.message })));
  }, []);
  useEffect(() => {
    if (!signedIn) return;
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [signedIn, load]);
  return [state, setState, load];
}

// Interim until phase 2.5d's "Log on to Grind" dialog: sends you to the Grind sign-in page.
function SignIn({ onCancel }) {
  const router = useRouter();
  const go = (e) => {
    e.preventDefault();
    router.push("/grind/login?next=%2Fgrind%2Fboard");
  };
  return (
    <div className="gr-dlg" role="dialog" aria-modal="true" aria-labelledby="gr-dlg-h" onKeyDown={(e) => e.key === "Escape" && onCancel()}>
      <form className="gr-dlg-box" onSubmit={go}>
        <p id="gr-dlg-h" className="gr-dlg-head">
          Windows Security
        </p>
        <div className="gr-dlg-body">
          <h2>Sign in to Grind</h2>
          <p className="wa-dim">Grind signs you in with Google or a one-time email link. You&apos;ll continue on the Grind page.</p>
        </div>
        <div className="gr-dlg-foot">
          <button type="submit" autoFocus className="wa-btn wa-btn--default">
            Continue
          </button>
          <button type="button" className="wa-btn" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}

export default function GrindApp() {
  const feed = useFeed();
  const owner = feed.owner;
  const signedIn = feed.signedIn;
  const [apps, setApps, loadApps] = useApplications(signedIn);
  const [f, setF] = useState(DEFAULTS);
  const [sort, setSort] = useState({ key: "seen", dir: -1 });
  const [sel, setSel] = useState(null);
  const [limit, setLimit] = useState(PAGE);
  const [note, setNote] = useState(null);
  const [now, setNow] = useState(0);
  const [since, setSince] = useState(null);
  const [tab, setTab] = useState("roles");
  const [signing, setSigning] = useState(false);
  const [saving, setSaving] = useState({});
  const [logging, setLogging] = useState(false);
  const [logDraft, setLogDraft] = useState(emptyDraft);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [editing, setEditing] = useState(null); // { row, draft } while the Properties dialog is open
  const q = useDeferredValue(f.q);
  const view = signedIn ? tab : "roles";

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const visit = () => {
      try {
        const last = Number(localStorage.getItem(VISIT_LAST)) || 0;
        let prev = Number(localStorage.getItem(VISIT_PREV)) || 0;
        if (last && Date.now() - last > SESSION_GAP) {
          prev = last;
          localStorage.setItem(VISIT_PREV, String(prev));
        }
        localStorage.setItem(VISIT_LAST, String(Date.now()));
        if (prev) setSince(prev);
      } catch {}
    };
    tick();
    visit();
    const t = setInterval(tick, 60_000);
    return () => clearInterval(t);
  }, []);

  const set = (patch) => {
    setF((s) => ({ ...s, ...patch }));
    setLimit(PAGE);
  };

  const applied = useMemo(() => new Map((apps.rows || []).filter((r) => r.link).map((r) => [urlKey(r.link), r])), [apps.rows]);
  const isApplied = useCallback((r) => applied.has(urlKey(r.url)), [applied]);
  const live = useMemo(() => ({ ...f, q, top: owner && f.top, hideApplied: signedIn && f.hideApplied }), [f, q, owner, signedIn]);
  const run = useCallback((over) => filterRoles(feed.roles, { ...live, ...over }, { now, since, isApplied }), [feed.roles, live, now, since, isApplied]);
  const filtered = useMemo(() => {
    const list = run({});
    const by = compare[sort.key];
    return list.sort((a, b) => by(a, b) * sort.dir || b.seen - a.seen);
  }, [run, sort]);
  const tracks = useMemo(() => {
    const base = run({ track: "all" });
    const out = { all: base.length };
    for (const t of BOARD_TRACKS) out[t.id] = base.filter((r) => r.track === t.id).length;
    return out;
  }, [run]);
  const regionCounts = useMemo(() => {
    const m = Object.fromEntries(REGIONS.map((g) => [g, 0]));
    for (const r of run({ regions: [] })) for (const g of r.regions) m[g]++;
    return m;
  }, [run]);
  const seasons = useMemo(() => seasonOptions(feed.roles), [feed.roles]);
  const fresh = useMemo(() => (since ? feed.roles.filter((r) => r.seen > since).length : 0), [feed.roles, since]);
  const picked = filtered.find((r) => r.id === sel) ?? null;
  const shown = filtered.slice(0, limit);
  const activeApps = (apps.rows || []).filter((r) => ACTIVE.has(r.status)).length;

  const openRole = (r) => {
    track("grind_click", "apply_opened");
    window.open(r.url, "_blank", "noopener,noreferrer");
  };

  const copy = async (url, company) => {
    try {
      await navigator.clipboard.writeText(url);
      setNote({ msg: `Copied the ${company} posting link.` });
    } catch {
      setNote({ msg: "Your browser blocked clipboard access. Open the posting and copy its address instead." });
    }
  };

  const unmark = async (r) => {
    const row = applied.get(urlKey(r.url));
    if (!row?.id || row.pending) return;
    setApps((a) => ({ ...a, rows: a.rows.filter((x) => x.id !== row.id) }));
    try {
      await removeApplication(row.id);
      setNote({ msg: `Unmarked ${r.company}.` });
    } catch {
      setApps((a) => ({ ...a, rows: [row, ...a.rows] }));
      setNote({ msg: `Couldn't unmark ${r.company}. Try again.` });
    }
  };

  const mark = async (r) => {
    if (isApplied(r)) return;
    const tmp = { id: `tmp-${r.id}`, pending: true, company: r.company, role: r.title, location: r.location, link: r.url, source: r.source, status: "Applied", dateApplied: null };
    setApps((a) => ({ ...a, rows: [tmp, ...(a.rows || [])] }));
    try {
      const saved = await addFromRole(r);
      if (saved.already) {
        setApps((a) => ({ ...a, rows: a.rows.filter((x) => x.id !== tmp.id) }));
        loadApps();
        setNote({ msg: `You were already tracking ${r.company}.` });
        return;
      }
      const row = { ...saved, pending: false };
      setApps((a) => ({ ...a, rows: a.rows.map((x) => (x.id === tmp.id ? row : x)) }));
      setNote({
        msg: `Marked ${r.company} as applied.`,
        action: {
          label: "Undo",
          run: async () => {
            setApps((a) => ({ ...a, rows: a.rows.filter((x) => x.id !== row.id) }));
            const ok = await removeApplication(row.id).then(() => true, () => false);
            if (!ok) setApps((a) => ({ ...a, rows: [row, ...a.rows] }));
            setNote({ msg: ok ? `Unmarked ${r.company}.` : `Couldn't undo ${r.company}. Try again.` });
          },
        },
      });
    } catch (e) {
      setApps((a) => ({ ...a, rows: a.rows.filter((x) => x.id !== tmp.id) }));
      setNote({ msg: `Couldn't save ${r.company}${e.message ? ` (${e.message})` : ""}. Try again.` });
    }
  };

  const setStatus = async (row, status, quiet = false) => {
    const prev = row.status;
    const patch = (to) => setApps((a) => ({ ...a, rows: a.rows.map((x) => (x.id === row.id ? { ...x, status: to } : x)) }));
    patch(status);
    setSaving((x) => ({ ...x, [row.id]: true }));
    try {
      await setApplicationStatus(row.id, status);
      if (!quiet) setNote({ msg: `${row.company} moved to ${status}.`, action: { label: "Undo", run: () => setStatus({ ...row, status }, prev, true) } });
    } catch (e) {
      patch(prev);
      setNote({ msg: `Couldn't update ${row.company}${e.message ? ` (${e.message})` : ""}. Try again.` });
    } finally {
      setSaving((x) => {
        const n = { ...x };
        delete n[row.id];
        return n;
      });
    }
  };

  // New application dialog: errors are thrown back to the dialog so it can show them on the field.
  const logApp = async (body) => {
    const row = await addApplication(body);
    setApps((a) => ({ ...a, rows: [row, ...(a.rows || [])] }));
    setLogDraft(emptyDraft());
    setLogging(false);
    setTab("apps");
    setNote({
      msg: `Logged ${row.company}.`,
      action: {
        label: "Undo",
        run: async () => {
          setApps((a) => ({ ...a, rows: a.rows.filter((x) => x.id !== row.id) }));
          const ok = await removeApplication(row.id).then(() => true, () => false);
          if (!ok) setApps((a) => ({ ...a, rows: [row, ...a.rows] }));
          setNote({ msg: ok ? `Removed ${row.company}.` : `Couldn't undo ${row.company}. Try again.` });
        },
      },
    });
  };

  // Properties dialog: saves every changed field on OK. Errors go back to the dialog.
  const saveProps = async (_body) => {
    const { row, draft } = editing;
    const patch = changesFrom(draft, row);
    if (!Object.keys(patch).length) return setEditing(null);
    const item = await updateApplication(row.id, patch);
    setApps((a) => ({ ...a, rows: a.rows.map((x) => (x.id === row.id ? item : x)) }));
    setEditing(null);
    setNote({ msg: `Saved ${item.company}.` });
  };

  const removeApp = async (row) => {
    setApps((a) => ({ ...a, rows: a.rows.filter((x) => x.id !== row.id) }));
    try {
      await removeApplication(row.id);
      setNote({
        msg: `Removed ${row.company}.`,
        action: {
          label: "Undo",
          run: async () => {
            try {
              const back = await restoreApplication(row.id);
              setApps((a) => ({ ...a, rows: [back, ...a.rows.filter((x) => x.id !== back.id)] }));
              setNote({ msg: `${row.company} is back.` });
            } catch {
              setNote({ msg: `Couldn't bring back ${row.company}. Try again.` });
            }
          },
        },
      });
    } catch (e) {
      setApps((a) => ({ ...a, rows: [row, ...a.rows] }));
      setNote({ msg: `Couldn't remove ${row.company}${e.message ? ` (${e.message})` : ""}. Try again.` });
    }
  };

  const signOut = async () => {
    await authClient.signOut().catch(() => {});
    setApps({ rows: null, error: null, loading: false });
    setTab("roles");
    setNote({ msg: "Signed out of Grind." });
    feed.reload();
  };

  const roleMenu = (r) => [
    { label: "Open posting", strong: true, onSelect: () => openRole(r) },
    { label: "Copy link", onSelect: () => copy(r.url, r.company) },
    ...(signedIn ? ["sep", isApplied(r) ? { label: "Unmark applied", onSelect: () => unmark(r) } : { label: "Mark applied", onSelect: () => mark(r) }] : []),
  ];

  const columns = [
    {
      key: "company",
      label: "Company",
      width: "minmax(120px, 1.1fr)",
      render: (r) => (
        <>
          {owner && r.tier === "A" && (
            <span className="gr-top" title="Top company">
              ★
            </span>
          )}
          <span>{r.company}</span>
        </>
      ),
    },
    { key: "title", label: "Role", width: "minmax(160px, 2fr)" },
    { key: "location", label: "Location", width: "minmax(100px, 1fr)" },
    { key: "season", label: "Term", width: "104px" },
    { key: "seen", label: "Posted", width: "72px", align: "end", dir: -1, render: (r) => (now ? ago(r.seen, now) : "") },
    ...(signedIn ? [{ key: "applied", label: "Applied", width: "84px", sort: false, render: (r) => applied.get(urlKey(r.url))?.status ?? "" }] : []),
  ];

  const toggleRegion = (g) => set({ regions: f.regions.includes(g) ? f.regions.filter((x) => x !== g) : [...f.regions, g] });
  const dirty = JSON.stringify({ ...f, q: f.q.trim() }) !== JSON.stringify(DEFAULTS);

  if (feed.loading && !feed.roles.length && !feed.error) return <div className="wa-loading">Loading roles…</div>;

  return (
    <div className="wa gr">
      {signedIn && (
        <div className="gr-tabbar">
          <div className="wa-tabs" role="tablist" aria-label="Grind">
            {[
              ["roles", "Open roles"],
              ["apps", "My applications"],
            ].map(([id, label]) => (
              <button key={id} type="button" role="tab" className="wa-tab" aria-selected={view === id} onClick={() => setTab(id)}>
                {label}
              </button>
            ))}
          </div>
          <button type="button" className="wa-cmd-btn gr-new-btn" aria-haspopup="dialog" onClick={() => setLogging(true)}>
            <span aria-hidden className="gr-new-plus">+</span> New application…
          </button>
        </div>
      )}
      {note && (
        <div className="wa-info" role="status">
          <WinIcon name="chart" className="wa-info-ico" />
          <span>{note.msg}</span>
          {note.action && (
            <button
              type="button"
              className="wa-btn"
              onClick={() => {
                note.action.run();
                setNote(null);
              }}
            >
              {note.action.label}
            </button>
          )}
          <button type="button" className="wa-btn gr-ok" onClick={() => setNote(null)}>
            OK
          </button>
        </div>
      )}
      {view === "apps" ? (
        <GrindApplications rows={apps.rows} error={apps.error} loading={apps.loading} onRetry={loadApps} onStatus={setStatus} saving={saving} onCopy={copy}
          onEdit={(row) => setEditing({ row, draft: draftFromRow(row) })} onRemove={removeApp} />
      ) : (
        <>
          <div className="wa-cmd gr-cmd">
            {[["all", "All"], ...BOARD_TRACKS.map((t) => [t.id, t.short])].map(([v, label]) => (
              <button key={v} type="button" className="wa-cmd-btn" aria-pressed={f.track === v} onClick={() => set({ track: v })}>
                {label} <span className="wa-dim">{tracks[v]}</span>
              </button>
            ))}
            <span className="wa-cmd-sep" />
            <label className="gr-field">
              <span>Posted</span>
              <select value={f.age} onChange={(e) => set({ age: e.target.value })}>
                <option value="all">Any time</option>
                <option value="today">Today</option>
                <option value="week">This week</option>
                <option value="month">This month</option>
                {since && <option value="new">Since last visit ({fresh})</option>}
              </select>
            </label>
            <label className="gr-field">
              <span>Term</span>
              <select value={f.season} onChange={(e) => set({ season: e.target.value })}>
                <option value="all">Any term</option>
                {seasons.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
            {owner && (
              <button type="button" className="wa-cmd-btn" aria-pressed={f.top} onClick={() => set({ top: !f.top })}>
                Top companies
              </button>
            )}
            {signedIn && (
              <button type="button" className="wa-cmd-btn" aria-pressed={f.hideApplied} onClick={() => set({ hideApplied: !f.hideApplied })}>
                Hide applied
              </button>
            )}
            <input type="search" className="gr-search" aria-label="Search roles" placeholder="Search roles" value={f.q}
              onChange={(e) => set({ q: e.target.value })}
              onKeyDown={(e) => {
                if (e.key !== "Enter" || signedIn || f.q.trim().toLowerCase() !== "runas") return;
                set({ q: "" });
                setSigning(true);
              }}
            />
          </div>
          <div className="wa-row">
            <nav className="wa-nav" aria-label="Regions">
              <p className="wa-nav-head">Regions</p>
              <button type="button" className="wa-nav-item" aria-pressed={!f.regions.length} onClick={() => set({ regions: [] })}>
                All regions
              </button>
              {REGIONS.filter((g) => regionCounts[g] || f.regions.includes(g)).map((g) => (
                <button key={g} type="button" className="wa-nav-item gr-region" aria-pressed={f.regions.includes(g)} onClick={() => toggleRegion(g)}>
                  <span>{g}</span>
                  <span className="wa-dim">{regionCounts[g]}</span>
                </button>
              ))}
              {signedIn && (
                <>
                  <p className="wa-nav-head">Account</p>
                  <button type="button" className="wa-nav-item" onClick={signOut}>
                    <WinIcon name="user" className="wa-nav-ico" />
                    Sign out
                  </button>
                  {!owner && (
                    <button type="button" className="wa-nav-item" onClick={() => setDeletingAccount(true)}>
                      Delete account…
                    </button>
                  )}
                  <a className="wa-nav-item" href="/grind/privacy" target="_blank" rel="noopener noreferrer">Privacy</a>
                  <a className="wa-nav-item" href="/grind/terms" target="_blank" rel="noopener noreferrer">Terms</a>
                </>
              )}
            </nav>
            <div className="wa-main gr-main">
              {feed.error ? (
                <div className="gr-empty">
                  <p>The pipeline feed didn&apos;t load: {feed.error}.</p>
                  <p className="wa-dim">GitHub may be rate-limiting. It usually clears within a minute.</p>
                  <button type="button" className="wa-btn" onClick={feed.reload}>
                    Try again
                  </button>
                </div>
              ) : (
                <DetailsList
                  label="Open roles"
                  columns={columns}
                  rows={shown}
                  rowKey={(r) => r.id}
                  selected={picked?.id ?? null}
                  onSelect={setSel}
                  onOpen={openRole}
                  sort={sort}
                  onSort={setSort}
                  menuFor={roleMenu}
                  empty={
                    <div className="wl-empty">
                      <p>No roles match these filters.</p>
                      {dirty && (
                        <button type="button" className="wa-btn" onClick={() => set(DEFAULTS)}>
                          Clear filters
                        </button>
                      )}
                    </div>
                  }
                  footer={
                    filtered.length > limit && (
                      <div className="wl-more">
                        <button type="button" className="wa-btn" onClick={() => setLimit((l) => l + PAGE)}>
                          Show {Math.min(PAGE, filtered.length - limit)} more
                        </button>
                      </div>
                    )
                  }
                />
              )}
            </div>
          </div>
          {picked && (
            <div className="wa-details gr-details">
              <WinIcon name="chart" className="wa-thumb-ico" />
              <div>
                <h3>
                  {picked.title} <span className="wa-dim">at</span> {picked.company}
                </h3>
                <p>{[picked.location, picked.season === "Unspecified" ? "Term not listed" : picked.season, `posted ${ago(picked.seen, now)} ago`, `via ${picked.source}`].filter(Boolean).join(", ")}</p>
                <div className="wa-details-actions">
                  <button type="button" className="wa-btn wa-btn--default" onClick={() => openRole(picked)}>
                    Open posting
                  </button>
                  <button type="button" className="wa-btn" onClick={() => copy(picked.url, picked.company)}>
                    Copy link
                  </button>
                  {signedIn &&
                    (isApplied(picked) ? (
                      <button type="button" className="wa-btn" disabled={applied.get(urlKey(picked.url))?.pending} onClick={() => unmark(picked)}>
                        Unmark applied
                      </button>
                    ) : (
                      <button type="button" className="wa-btn" onClick={() => mark(picked)}>
                        Mark applied
                      </button>
                    ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}
      <div className="wa-status">
        {view === "apps" ? (
          <span>
            {(apps.rows || []).length} applications, {activeApps} active
          </span>
        ) : (
          <span>
            {filtered.length.toLocaleString()} of {feed.roles.length.toLocaleString()} roles
          </span>
        )}
        {feed.generatedAt && now > 0 && <span>Updated {ago(Date.parse(feed.generatedAt), now)} ago</span>}
        {view === "roles" && dirty && (
          <button type="button" className="wa-link gr-clear" onClick={() => set(DEFAULTS)}>
            Clear filters
          </button>
        )}
      </div>
      {signing && <SignIn onCancel={() => setSigning(false)} />}
      {deletingAccount && signedIn && <GrindDeleteDialog count={apps.rows?.length ?? null} onCancel={() => setDeletingAccount(false)} />}
      {editing && signedIn && (
        <GrindLogDialog mode="edit" draft={editing.draft} setDraft={(fn) => setEditing((x) => x && { ...x, draft: typeof fn === "function" ? fn(x.draft) : fn })}
          roles={feed.roles} apps={apps.rows} onSubmit={saveProps} onCancel={() => setEditing(null)}
          onShow={() => { setEditing(null); setNote({ msg: "That link is already on another application." }); }} />
      )}
      {logging && signedIn && (
        <GrindLogDialog draft={logDraft} setDraft={setLogDraft} roles={feed.roles} apps={apps.rows} onSubmit={logApp}
          onCancel={() => setLogging(false)}
          onShow={() => { setLogging(false); setTab("apps"); setNote({ msg: "It's already in My applications." }); }} />
      )}
    </div>
  );
}
