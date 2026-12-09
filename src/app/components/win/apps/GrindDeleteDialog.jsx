"use client";
import { useEffect, useId, useRef, useState } from "react";
import { deleteAccount } from "@/app/grind/lib/applications";

/** Windows look for "Delete my account": same rule as the board's (type `delete` to arm it). */
export default function GrindDeleteDialog({ count, onCancel }) {
  const uid = useId();
  const input = useRef(null);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const armed = typed.trim().toLowerCase() === "delete";
  useEffect(() => { input.current?.focus(); }, []);

  const confirm = async (e) => {
    e.preventDefault();
    if (!armed || busy) return;
    setBusy(true);
    try {
      await deleteAccount();
      // A full load, not router.push: nothing from the signed-in session survives in memory.
      window.location.assign("/grind?deleted=1"); // eslint-disable-line @next/next/no-location-assign-relative-destination
    } catch (err) {
      setError(err.message || "Couldn't delete your account. Try again.");
      setBusy(false);
    }
  };

  const what = count == null ? "all your applications" : count === 1 ? "your 1 application" : `your ${count} applications`;
  return (
    <div className="gr-dlg" role="alertdialog" aria-modal="true" aria-labelledby={`${uid}-h`} aria-describedby={`${uid}-d`}
      onKeyDown={(e) => { if (e.key === "Escape" && !busy) { e.stopPropagation(); onCancel(); } }}>
      <form className="gr-dlg-box" onSubmit={confirm} noValidate>
        <p className="gr-dlg-head">Delete account</p>
        <div className="gr-dlg-body">
          <h2 id={`${uid}-h`}>Delete your Grind account?</h2>
          <p id={`${uid}-d`}>
            This permanently deletes your account, {what}, their history and your settings. It can&apos;t be undone.
            {count > 0 && <> <a className="wa-link" href="/api/grind/applications/export" download>Export CSV</a> first if you want a copy.</>}
          </p>
          <label className="gr-field" style={{ display: "grid", gap: 4, marginTop: 12 }}>
            <span>Type delete to confirm:</span>
            <input ref={input} className="gr-new-input" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" spellCheck={false} />
          </label>
          {error && <p role="alert" className="gr-dlg-err">{error}</p>}
        </div>
        <div className="gr-dlg-foot">
          <button type="submit" className="wa-btn wa-btn--default" disabled={!armed || busy}>{busy ? "Deleting…" : "Delete"}</button>
          <button type="button" className="wa-btn" onClick={onCancel} disabled={busy}>Cancel</button>
        </div>
      </form>
    </div>
  );
}
