"use client";
import { useEffect, useId, useRef, useState } from "react";
import { STATUSES, metaFor } from "@/app/grind/lib/status";
import { LIMITS, SOURCES, check, fromIssues, today, toPayload } from "@/app/grind/lib/logForm";
import { fillFromRole, suggestCompanies, suggestLocations, suggestRoles } from "@/app/grind/lib/autofill";
import { readingText, useAutofill } from "@/app/grind/lib/useAutofill";
import { AutoInput } from "@/app/grind/components/AutoInput";

const auto = { wrap: "gr-ac", input: "gr-ac-input", ghost: "gr-ac-ghost", list: "gr-ac-list", option: "gr-ac-opt", active: "is-active", hint: "gr-ac-hint" };

/** Windows look for the Log application form: same logic as the board's (logForm.js + autofill). */
export default function GrindLogDialog({ draft, setDraft, roles, apps, onSubmit, onCancel, onShow, mode = "new" }) {
  const edit = mode === "edit";
  const uid = useId();
  const id = (k) => `${uid}-${k}`;
  const first = useRef(null);
  const formRef = useRef(null);
  const [errors, setErrors] = useState({});
  const [already, setAlready] = useState(null);
  const [busy, setBusy] = useState(false);
  const af = useAutofill({ draft, setDraft, roles, apps });

  useEffect(() => { first.current?.focus(); }, []);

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
  const own = (k, v) => {
    af.typed(k);
    set({ [k]: v });
  };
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

  const err = (k) => (errors[k] ? { "aria-invalid": true, "aria-describedby": `${id(k)}-err` } : {});
  const msg = (k) => errors[k] && <p id={`${id(k)}-err`} className="gr-dlg-err">{errors[k]}</p>;

  return (
    <div className="gr-dlg" role="dialog" aria-modal="true" aria-labelledby={id("h")}
      onKeyDown={(e) => {
        if (e.key === "Escape") { e.stopPropagation(); onCancel(); }
        else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); formRef.current?.requestSubmit(); }
      }}>
      <form ref={formRef} className="gr-dlg-box gr-new" onSubmit={submit} noValidate>
        <p id={id("h")} className="gr-dlg-head">{edit ? `${draft.company || "Application"} Properties` : "New application"}</p>
        <div className="gr-dlg-body">
          {!edit && <p className="wa-dim">Log one you found off the board. Paste the link first: Grind fills in what it can.</p>}
          <div className="gr-new-grid">
            <label htmlFor={id("link")}>Link:</label>
            <div>
              <input ref={first} id={id("link")} type="url" inputMode="url" className="gr-new-input" value={draft.link} maxLength={LIMITS.link} autoComplete="off" spellCheck={false}
                onChange={(e) => {
                  own("link", e.target.value);
                  af.linkEdited(e.target.value);
                  if (e.nativeEvent.inputType === "insertFromPaste") readLink(e.target.value);
                }}
                onBlur={(e) => readLink(e.target.value)} placeholder="https://" {...err("link")} />
              {msg("link")}
              <p aria-live="polite" className="gr-new-note">{readingText(af.reading)}</p>
              {already && (
                <p role="status" className="gr-new-note">
                  You&apos;re already tracking this link.{" "}
                  {already !== true && <button type="button" className="wa-link" onClick={() => onShow(already)}>Show it</button>}
                </p>
              )}
            </div>

            <label htmlFor={id("company")}>Company:</label>
            <div>
              <AutoInput id={id("company")} cls={auto} value={draft.company} maxLength={LIMITS.company} required
                items={suggestCompanies(af.index, draft.company)}
                onChange={(e) => own("company", e.target.value)} onPick={(item) => own("company", item.value)} {...err("company")} />
              {msg("company")}
            </div>

            <label htmlFor={id("role")}>Role:</label>
            <div>
              <AutoInput id={id("role")} cls={auto} value={draft.role} maxLength={LIMITS.role} openOnFocus
                items={suggestRoles(af.index, draft.company, draft.role)} onChange={(e) => own("role", e.target.value)} onPick={pickRole} {...err("role")} />
              {msg("role")}
            </div>

            <label htmlFor={id("location")}>Location:</label>
            <div>
              <AutoInput id={id("location")} cls={auto} value={draft.location} maxLength={LIMITS.location}
                items={suggestLocations(af.index, draft.company, draft.location)}
                onChange={(e) => own("location", e.target.value)} onPick={(item) => own("location", item.value)} {...err("location")} />
              {msg("location")}
            </div>

            <label htmlFor={id("source")}>Found via:</label>
            <div className="gr-new-pair">
              <select id={id("source")} value={draft.source} onChange={(e) => set({ source: e.target.value })}>
                <option value="">(not set)</option>
                {SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              {draft.source === "Other" && (
                <input id={id("sourceOther")} aria-label="Where you found it" className="gr-new-input" value={draft.sourceOther} maxLength={LIMITS.source}
                  onChange={(e) => set({ sourceOther: e.target.value })} placeholder="Handshake, a career fair…" {...err("sourceOther")} />
              )}
              {msg("sourceOther")}
            </div>

            <label htmlFor={id("status")}>Status:</label>
            <div className="gr-new-pair">
              <select id={id("status")} value={draft.status} onChange={(e) => set({ status: e.target.value })}>
                {STATUSES.map((s) => <option key={s} value={s}>{metaFor(s).label}</option>)}
              </select>
              <label htmlFor={id("date")} className="gr-new-inline">Applied:</label>
              <input id={id("date")} type="date" className="gr-new-input gr-new-date" value={draft.date} max={today()} min="2000-01-01"
                onChange={(e) => set({ date: e.target.value })} {...err("date")} />
            </div>
            {errors.date && <><span />{msg("date")}</>}

            <label htmlFor={id("notes")}>Notes:</label>
            <div>
              <textarea id={id("notes")} className="gr-new-input gr-new-notes" rows={3} value={draft.notes} maxLength={LIMITS.notes}
                onChange={(e) => set({ notes: e.target.value })} {...err("notes")} />
              {msg("notes")}
            </div>
          </div>
          {errors.form && <p role="alert" className="gr-dlg-err">{errors.form}</p>}
        </div>
        <div className="gr-dlg-foot">
          <button type="submit" className="wa-btn wa-btn--default" disabled={busy}>{busy ? "Saving…" : edit ? "OK" : "Save"}</button>
          <button type="button" className="wa-btn" onClick={onCancel}>Cancel</button>
        </div>
      </form>
    </div>
  );
}
