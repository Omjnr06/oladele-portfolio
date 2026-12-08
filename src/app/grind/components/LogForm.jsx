"use client";
import { useEffect, useId, useRef, useState } from "react";
import { STATUSES, metaFor } from "../lib/status";
import { LIMITS, SOURCES, check, fromIssues, today, toPayload } from "../lib/logForm";
import { fillFromRole, suggestCompanies, suggestLocations, suggestRoles } from "../lib/autofill";
import { readingText, useAutofill } from "../lib/useAutofill";
import { AutoInput } from "./AutoInput";
import { Chip, Segmented } from "./Controls";
import { Kbd } from "./Kbd";

export const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
// Notion-style property row: label left, value right, the whole row lights up on hover and while you type in it.
export const rowCls = "grid grid-cols-[6.5rem_minmax(0,1fr)] items-start gap-x-4 rounded-md px-3 transition-[background-color] duration-150 hover:bg-bright/[0.04] focus-within:bg-bright/[0.06] sm:grid-cols-[8rem_minmax(0,1fr)]";
export const labelCls = "flex h-10 items-center text-sm text-muted";
export const inputCls = "h-10 w-full min-w-0 bg-transparent text-base text-fg placeholder:text-muted/60 focus:outline-none md:text-sm aria-[invalid=true]:placeholder:text-err-soft/70";
export const auto = {
  wrap: "min-w-0",
  input: `relative ${inputCls}`,
  ghost: "pointer-events-none absolute inset-0 flex h-10 items-center overflow-hidden whitespace-pre text-base text-muted/50 md:text-sm",
  list: "absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-auto rounded-[10px] border border-line-strong bg-panel-2 p-1 shadow-[0_1px_2px_rgb(0_0_0/.3),0_8px_24px_-4px_rgb(0_0_0/.5)]",
  option: "flex h-9 cursor-pointer items-center justify-between gap-4 rounded-md px-3 text-sm text-fg/85",
  active: "bg-bright/[0.08] text-fg",
  hint: "shrink-0 truncate font-mono text-[11px] text-muted",
};

export function Row({ id, label, error, mark, children }) {
  return (
    <div className={rowCls}>
      <label htmlFor={id} className={`${labelCls} gap-2`}>{label}{mark}</label>
      <div className="min-w-0">
        {children}
        {error && <p id={`${id}-err`} className="pb-2 text-xs text-err-soft">{error}</p>}
      </div>
    </div>
  );
}

/**
 * Log an application you found off the board (LinkedIn, an Instagram story, a referral...).
 * The draft lives in the parent so closing the form by accident doesn't lose what you typed.
 */
export function LogForm({ draft, setDraft, onSubmit, onClose, onReveal, roles, apps }) {
  const uid = useId();
  const id = (k) => `${uid}-${k}`;
  const companyRef = useRef(null);
  const formRef = useRef(null);
  const [errors, setErrors] = useState({});
  const [already, setAlready] = useState(null);
  const [busy, setBusy] = useState(false);
  const af = useAutofill({ draft, setDraft, roles, apps });

  useEffect(() => { companyRef.current?.focus(); }, []);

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

  // Typing or picking in a field makes it yours: autofill won't touch it again.
  const own = (k, v) => {
    af.typed(k);
    set({ [k]: v });
  };
  // A link (pasted, or when you leave the field) fills what it can into fields you haven't filled.
  const readLink = (v) => {
    setErrors(({ company, role, location, ...rest }) => rest);
    af.onLink(v);
  };
  const pickRole = (item) => {
    own("role", item.value);
    if (item.role) {
      const { company, location, link } = fillFromRole(item.role);
      af.fill({ company, location, link });
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const problems = check(draft);
    setErrors(problems);
    if (Object.keys(problems).length) {
      formRef.current?.querySelector(`#${CSS.escape(id(Object.keys(problems)[0]))}`)?.focus();
      return;
    }
    setBusy(true);
    try {
      await onSubmit(toPayload(draft));
      af.reset();
    } catch (err) {
      if (err.code === "ALREADY_TRACKED") setAlready(err.id || true);
      else if (err.code === "INVALID") setErrors(fromIssues(err.issues));
      else setErrors({ form: `Couldn't save it${err.message ? ` (${err.message.replace(/\.$/, "")})` : ""}. Try again.` });
    } finally {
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
      formRef.current?.requestSubmit();
    }
  };

  const err = (k) => (errors[k] ? { "aria-invalid": true, "aria-describedby": `${id(k)}-err` } : {});

  return (
    <form ref={formRef} onSubmit={submit} onKeyDown={onKeyDown} noValidate aria-labelledby={id("h")}
      className="rounded-[10px] border border-line bg-panel/60 p-2">
      <div className="flex items-center justify-between px-3 pb-2 pt-2">
        <h3 id={id("h")} className="text-sm font-semibold text-fg">Log an application</h3>
        <span className="hidden font-mono text-[11px] text-muted md:inline"><Kbd>esc</Kbd> to close</span>
      </div>

      <div className="grid gap-1">
        <Row id={id("company")} label="Company" error={errors.company}>
          <AutoInput inputRef={companyRef} id={id("company")} value={draft.company} maxLength={LIMITS.company} required cls={auto}
            items={suggestCompanies(af.index, draft.company)}
            onChange={(e) => own("company", e.target.value)} onPick={(item) => own("company", item.value)}
            placeholder="Who did you apply to?" {...err("company")} />
        </Row>
        <Row id={id("role")} label="Role" error={errors.role}>
          <AutoInput id={id("role")} value={draft.role} maxLength={LIMITS.role} cls={auto} openOnFocus
            items={suggestRoles(af.index, draft.company, draft.role)}
            onChange={(e) => own("role", e.target.value)} onPick={pickRole}
            placeholder="Software Engineering Intern" {...err("role")} />
        </Row>
        <Row id={id("link")} label="Link" error={errors.link}>
          <input id={id("link")} type="url" inputMode="url" value={draft.link} maxLength={LIMITS.link} autoComplete="off" spellCheck={false}
            onChange={(e) => {
              own("link", e.target.value);
              af.linkEdited(e.target.value);
              if (e.nativeEvent.inputType === "insertFromPaste") readLink(e.target.value);
            }}
            onBlur={(e) => readLink(e.target.value)}
            placeholder="Paste the posting link" className={inputCls} {...err("link")} />
          <p aria-live="polite" className="flex min-h-0 items-center gap-2 text-xs text-muted empty:hidden">
            {af.reading && (
              <>
                {af.reading.state === "reading" && <span aria-hidden className="size-1.5 animate-pulse rounded-full bg-accent-2 motion-reduce:animate-none" />}
                <span className="pb-2">{readingText(af.reading)}</span>
              </>
            )}
          </p>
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
          <AutoInput id={id("location")} value={draft.location} maxLength={LIMITS.location} cls={auto}
            items={suggestLocations(af.index, draft.company, draft.location)}
            onChange={(e) => own("location", e.target.value)} onPick={(item) => own("location", item.value)}
            placeholder="Toronto, ON or Remote" {...err("location")} />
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
              <input id={id("sourceOther")} aria-label="Where you found it" value={draft.sourceOther} maxLength={LIMITS.source} autoComplete="off"
                onChange={(e) => set({ sourceOther: e.target.value })} placeholder="Handshake, a career fair, Discord…" className={inputCls} {...err("sourceOther")} />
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
          <input id={id("date")} type="date" value={draft.date} max={today()} min="2000-01-01"
            onChange={(e) => set({ date: e.target.value })} className={`${inputCls} [color-scheme:dark] paper:[color-scheme:light]`} {...err("date")} />
        </Row>
        <Row id={id("notes")} label="Notes" error={errors.notes}>
          <textarea id={id("notes")} value={draft.notes} maxLength={LIMITS.notes} rows={3}
            onChange={(e) => set({ notes: e.target.value })} placeholder="Referral name, recruiter, what stood out…"
            className={`${inputCls} h-auto min-h-20 resize-y py-2 leading-relaxed`} {...err("notes")} />
        </Row>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-line px-3 pt-3 pb-1">
        {errors.form && <p role="alert" className="mr-auto text-sm text-err-soft">{errors.form}</p>}
        <span className="mr-auto hidden font-mono text-[11px] text-muted lg:inline"><Kbd>ctrl</Kbd><Kbd>↵</Kbd> from notes</span>
        <button type="button" onClick={onClose}
          className={`h-10 rounded-lg px-4 text-sm text-muted transition-[color,transform] duration-150 hover:text-fg active:scale-[0.97] ${focusRing}`}>
          Cancel
        </button>
        <button type="submit" disabled={busy}
          className={`flex h-10 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-medium text-ink transition-[filter,transform,opacity] duration-150 hover:brightness-110 active:scale-[0.97] disabled:cursor-wait disabled:opacity-70 ${focusRing}`}>
          {busy ? "Logging…" : "Log application"}
          {!busy && <span aria-hidden className="hidden font-mono text-[11px] opacity-70 md:inline">↵</span>}
        </button>
      </div>
    </form>
  );
}
