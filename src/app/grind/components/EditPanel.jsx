"use client";
import { useEffect, useId, useRef, useState } from "react";
import { STATUSES, metaFor } from "../lib/status";
import { LIMITS, SOURCES, fromIssues, today } from "../lib/logForm";
import { changesFrom, editProblems, historyOf } from "../lib/editForm";
import { suggestCompanies, suggestLocations, suggestRoles } from "../lib/autofill";
import { AutoInput } from "./AutoInput";
import { Chip, Segmented } from "./Controls";
import { Kbd } from "./Kbd";
import { Row, auto, focusRing, inputCls, labelCls, rowCls } from "./LogForm";

const day = (at) => (at ? new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "");
// Never suggest a field's own saved value: Tab would accept it and quietly undo a shortened edit.
const besides = (items, saved) => items.filter((i) => i.value !== saved);

/**
 * Edit an application under its row. Nothing is saved until you choose Save changes.
 * The draft lives in the parent, so closing the panel keeps it; Cancel throws it away.
 */
export function EditPanel({ row, events, index, draft, setDraft, onSave, onCancel, onClose, onRemove, onReveal }) {
  const uid = useId();
  const id = (k) => `${uid}-${k}`;
  const formRef = useRef(null);
  const [errors, setErrors] = useState({});
  const [already, setAlready] = useState(null);
  const [busy, setBusy] = useState(false);
  const changes = changesFrom(draft, row);
  const dirty = Object.keys(changes).length > 0;

  // Opening it puts you in the first field, ready to type.
  const companyId = id("company");
  useEffect(() => {
    formRef.current?.querySelector(`#${CSS.escape(companyId)}`)?.focus({ preventScroll: true });
  }, [companyId]);

  const set = (patch) => {
    setDraft((d) => ({ ...d, ...patch }));
    setErrors((e) => {
      const n = { ...e };
      for (const k of Object.keys(patch)) delete n[k];
      delete n.form;
      return n;
    });
    if ("link" in patch) setAlready(null);
  };

  const submit = async (e) => {
    e?.preventDefault();
    if (busy || !dirty) return;
    const problems = editProblems(draft, row);
    setErrors(problems);
    if (Object.keys(problems).length) {
      formRef.current?.querySelector(`#${CSS.escape(id(Object.keys(problems)[0]))}`)?.focus();
      return;
    }
    setBusy(true);
    try {
      await onSave(row, changes);
    } catch (err) {
      if (err.code === "ALREADY_TRACKED") setAlready(err.id || true);
      else if (err.code === "INVALID") setErrors(fromIssues(err.issues));
      else setErrors({ form: `Couldn't save${err.message ? ` (${err.message.replace(/\.$/, "")})` : ""}. Try again.` });
      setBusy(false);
    }
  };

  const onKeyDown = (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      submit();
    }
  };

  const err = (k) => (errors[k] ? { "aria-invalid": true, "aria-describedby": `${id(k)}-err` } : {});
  const history = historyOf(row, events || []);

  return (
    <form ref={formRef} onSubmit={submit} onKeyDown={onKeyDown} noValidate aria-label={`Edit ${row.company}`}
      className="grid gap-6 border-t border-line bg-bright/[0.015] px-2 py-4 paper:bg-transparent md:grid-cols-[minmax(0,1fr)_15rem] md:px-4">
      <div className="grid content-start gap-1">
        <Row id={id("company")} label="Company" error={errors.company}>
          <AutoInput id={id("company")} cls={auto} maxLength={LIMITS.company} required value={draft.company}
            items={besides(suggestCompanies(index, draft.company), row.company)}
            onChange={(e) => set({ company: e.target.value })} onPick={(item) => set({ company: item.value })} {...err("company")} />
        </Row>
        <Row id={id("role")} label="Role" error={errors.role}>
          <AutoInput id={id("role")} cls={auto} maxLength={LIMITS.role} placeholder="Not set" value={draft.role}
            items={besides(suggestRoles(index, draft.company, draft.role), row.role)}
            onChange={(e) => set({ role: e.target.value })} onPick={(item) => set({ role: item.value })} {...err("role")} />
        </Row>
        <Row id={id("link")} label="Link" error={errors.link}>
          <div className="flex items-center gap-2">
            <input id={id("link")} type="url" inputMode="url" maxLength={LIMITS.link} autoComplete="off" spellCheck={false}
              placeholder="Paste the posting link" className={inputCls} value={draft.link}
              onChange={(e) => set({ link: e.target.value })} {...err("link")} />
            {row.link && (
              <a href={row.link} target="_blank" rel="noopener noreferrer" aria-label={`Open the ${row.company} posting in a new tab`}
                className={`flex size-10 shrink-0 items-center justify-center rounded-md text-muted transition-[color,background-color] duration-150 hover:bg-bright/[0.05] hover:text-accent ${focusRing}`}>
                <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M7 17 17 7M8 7h9v9" /></svg>
              </a>
            )}
          </div>
          {already && (
            <p role="status" className="flex flex-wrap items-center gap-x-2 pb-2 text-xs text-accent-2-300">
              You&apos;re already tracking this link.
              {already !== true && (
                <button type="button" onClick={() => onReveal(already)} className={`h-8 rounded-md px-2 font-medium text-accent hover:bg-accent/10 ${focusRing}`}>Show it</button>
              )}
            </p>
          )}
        </Row>
        <Row id={id("location")} label="Location" error={errors.location}>
          <AutoInput id={id("location")} cls={auto} maxLength={LIMITS.location} placeholder="Not set" value={draft.location}
            items={besides(suggestLocations(index, draft.company, draft.location), row.location)}
            onChange={(e) => set({ location: e.target.value })} onPick={(item) => set({ location: item.value })} {...err("location")} />
        </Row>
        <div className={rowCls}>
          <span id={id("source")} className={labelCls}>Found via</span>
          <div className="min-w-0 py-1">
            <div role="group" aria-labelledby={id("source")} className="flex flex-wrap items-center gap-2 py-1">
              {SOURCES.map((s) => (
                <Chip key={s} tone="private" active={draft.source === s} onClick={() => set({ source: draft.source === s ? "" : s })}>{s}</Chip>
              ))}
            </div>
            {draft.source === "Other" && (
              <input id={id("sourceOther")} aria-label="Where you found it" maxLength={LIMITS.source} autoComplete="off"
                placeholder="Handshake, a career fair, Discord…" className={inputCls} value={draft.sourceOther}
                onChange={(e) => set({ sourceOther: e.target.value })} {...err("sourceOther")} />
            )}
            {errors.sourceOther && <p id={`${id("sourceOther")}-err`} className="pb-2 text-xs text-err-soft">{errors.sourceOther}</p>}
          </div>
        </div>
        <div className={rowCls}>
          <span className={labelCls}>Status</span>
          <div className="min-w-0 py-1 md:w-fit">
            <Segmented wrap id={id("status")} label="Status" value={draft.status} onChange={(v) => set({ status: v })}
              options={STATUSES.map((s) => ({ value: s, label: metaFor(s).label }))} />
          </div>
        </div>
        <Row id={id("date")} label="Applied" error={errors.date}>
          <input id={id("date")} type="date" max={today()} min="2000-01-01" value={draft.date}
            onChange={(e) => set({ date: e.target.value })}
            className={`${inputCls} [color-scheme:dark] paper:[color-scheme:light]`} {...err("date")} />
        </Row>
        <Row id={id("notes")} label="Notes" error={errors.notes}>
          <textarea id={id("notes")} maxLength={LIMITS.notes} rows={3} placeholder="Referral name, recruiter, what stood out…"
            className={`${inputCls} h-auto min-h-20 resize-y py-2 leading-relaxed`} value={draft.notes}
            onChange={(e) => set({ notes: e.target.value })} {...err("notes")} />
        </Row>

        <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-line px-3 pt-3">
          {errors.form && <p role="alert" className="mr-auto text-sm text-err-soft">{errors.form}</p>}
          <span className="mr-auto hidden font-mono text-[11px] text-muted lg:inline"><Kbd>ctrl</Kbd><Kbd>↵</Kbd> to save, <Kbd>esc</Kbd> to close</span>
          <button type="button" onClick={onCancel}
            className={`h-10 rounded-lg px-4 text-sm text-muted transition-[color,transform] duration-150 hover:text-fg active:scale-[0.97] ${focusRing}`}>
            Cancel
          </button>
          <button type="submit" disabled={!dirty || busy}
            className={`h-10 rounded-lg bg-accent px-4 text-sm font-medium text-ink transition-[filter,transform,opacity] duration-150 hover:brightness-110 active:scale-[0.97] disabled:opacity-50 disabled:hover:brightness-100 disabled:active:scale-100 ${busy ? "cursor-wait" : "disabled:cursor-not-allowed"} ${focusRing}`}>
            {busy ? "Saving…" : "Save changes"}
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-6 px-3 md:border-l md:border-line md:pl-6 md:pr-0">
        <section aria-labelledby={id("hist")}>
          <h4 id={id("hist")} className="mb-3 font-mono text-[11px] uppercase tracking-[0.12em] text-muted">History</h4>
          <ol className="grid gap-3">
            {history.map((h, i) => (
              <li key={`${h.at}-${i}`} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3">
                <span aria-hidden className="mt-1.5 size-2 rounded-[2px]" style={{ background: metaFor(h.status).fill }} />
                <span className="min-w-0 text-sm text-fg/85">
                  {h.logged ? <>Logged{h.status !== "Applied" && <> as {metaFor(h.status).label}</>}</> : metaFor(h.status).label}
                  <span className="block font-mono text-[11px] text-muted" suppressHydrationWarning>{day(h.at)}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>
        <button type="button" onClick={() => onRemove(row)}
          className={`mt-auto h-10 self-start rounded-lg px-3 text-sm text-muted transition-[color,background-color,transform] duration-150 hover:bg-err/10 hover:text-err-soft active:scale-[0.97] md:-ml-3 ${focusRing}`}>
          Remove application
        </button>
      </div>
    </form>
  );
}
