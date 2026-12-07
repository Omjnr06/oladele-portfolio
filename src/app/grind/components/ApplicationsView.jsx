"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { hydrateRows } from "../lib/rows";
import { addApplication, listApplications, listEvents, removeApplication, setApplicationStatus } from "../lib/applications";
import { Dashboard } from "./Dashboard";
import { Toast } from "./Toast";

/** /grind/applications: your applications, the charts, and the Log application form. */
export default function ApplicationsView({ feedRows, show }) {
  const roles = useMemo(() => hydrateRows(feedRows || []), [feedRows]);
  const [applied, setApplied] = useState({ rows: null, error: null, loading: false });
  const [events, setEvents] = useState([]);
  const [saving, setSaving] = useState({});
  const [toast, setToast] = useState(null);
  const showToast = useCallback((t) => setToast({ key: Date.now(), ...t }), []);
  const dismiss = useCallback(() => setToast(null), []);

  const load = useCallback(async () => {
    setApplied((a) => ({ ...a, loading: true, error: null }));
    try {
      const [rows, ev] = await Promise.all([listApplications(), listEvents()]);
      setApplied({ rows, error: null, loading: false });
      setEvents(ev);
    } catch (e) {
      setApplied((a) => ({ ...a, loading: false, error: e.message }));
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const patchRow = (id, patch) => setApplied((a) => ({ ...a, rows: a.rows?.map((x) => (x.id === id ? { ...x, ...patch } : x)) ?? a.rows }));

  const setStatus = useCallback(async (row, status, { quiet } = {}) => {
    const prev = row.status;
    patchRow(row.id, { status });
    setSaving((x) => ({ ...x, [row.id]: true }));
    try {
      await setApplicationStatus(row.id, status);
      setEvents((ev) => [...ev, { id: row.id, from: prev, to: status, at: new Date().toISOString() }]);
      if (!quiet) showToast({ msg: `${row.company} moved to ${status}.`, action: { label: "Undo", run: () => setStatus({ ...row, status }, prev, { quiet: true }) } });
    } catch (e) {
      patchRow(row.id, { status: prev });
      showToast({ msg: `Couldn't update ${row.company}${e.message ? ` (${e.message})` : ""}. Try again.`, error: true });
    } finally {
      setSaving((x) => { const n = { ...x }; delete n[row.id]; return n; });
    }
  }, [showToast]);

  const unlog = useCallback(async (row) => {
    setApplied((a) => ({ ...a, rows: a.rows?.filter((x) => x.id !== row.id) ?? a.rows }));
    try {
      await removeApplication(row.id);
      showToast({ msg: `Removed ${row.company}.` });
    } catch (e) {
      setApplied((a) => ({ ...a, rows: a.rows ? [row, ...a.rows] : a.rows }));
      showToast({ msg: `Couldn't remove ${row.company}${e.message ? ` (${e.message})` : ""}. Try again.`, error: true });
    }
  }, [showToast]);

  const logApp = useCallback(async (body) => {
    const row = await addApplication(body);
    setApplied((a) => ({ ...a, rows: a.rows ? [row, ...a.rows] : [row] }));
    showToast({ msg: `Logged ${row.company}.`, action: { label: "Undo", run: () => unlog(row) } });
    return row;
  }, [showToast, unlog]);

  return (
    <>
      <Dashboard rows={applied.rows} events={events} error={applied.error} loading={applied.loading} onRetry={load}
        onStatusChange={setStatus} saving={saving} onLog={logApp} roles={roles} show={show} />
      <Toast toast={toast} onDismiss={dismiss} />
    </>
  );
}
