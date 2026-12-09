"use client";
import { useEffect, useId, useRef, useState } from "react";
import { deleteAccount, listApplications } from "../lib/applications";
import { NAME } from "@/lib/grind/brand";

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

/**
 * "Delete my account" confirmation. You type `delete` to arm the button; on success the page goes to
 * the public board with a note (the server has already cleared the sign-in cookies).
 */
export function DeleteAccount({ onClose }) {
  const ref = useRef(null);
  const input = useRef(null);
  const uid = useId();
  const [typed, setTyped] = useState("");
  const [count, setCount] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const armed = typed.trim().toLowerCase() === "delete";

  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    input.current?.focus();
    let live = true;
    listApplications().then((rows) => live && setCount(rows.length), () => {});
    return () => { live = false; };
  }, []);

  const confirm = async (e) => {
    e.preventDefault();
    if (!armed || busy) return;
    setBusy(true);
    setError(null);
    try {
      await deleteAccount();
      // A full load, not router.push: nothing from the signed-in session survives in memory.
      window.location.assign("/grind?deleted=1"); // eslint-disable-line @next/next/no-location-assign-relative-destination
    } catch (err) {
      setError(err.code === "OWNER" ? err.message : `Couldn't delete your account${err.message ? ` (${err.message.replace(/\.$/, "")})` : ""}. Try again.`);
      setBusy(false);
    }
  };

  const what = count == null ? "all your applications" : count === 1 ? "your 1 application" : `your ${count.toLocaleString()} applications`;

  return (
    <dialog ref={ref} aria-labelledby={`${uid}-h`} aria-describedby={`${uid}-d`} onClose={onClose}
      onClick={(e) => e.target === ref.current && !busy && ref.current.close()}
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-[10px] border border-line-strong bg-panel-2 p-0 text-fg shadow-[0_1px_2px_rgb(0_0_0/.3),0_16px_48px_-8px_rgb(0_0_0/.6)] backdrop:bg-black/60 paper:rounded-[4px] paper:backdrop:bg-black/30">
      <form onSubmit={confirm} className="grid gap-4 p-6">
        <h2 id={`${uid}-h`} className="text-xl font-semibold tracking-[-0.02em]">Delete your {NAME} account?</h2>
        <div id={`${uid}-d`} className="grid gap-2 text-sm leading-relaxed text-fg/80">
          <p>This permanently deletes your account, {what}, their history and your settings. It can&apos;t be undone.</p>
          {count > 0 && (
            <p>
              Want a copy first?{" "}
              <a href="/api/grind/applications/export" download className={`font-medium text-accent hover:underline ${focusRing}`}>Export CSV</a>
            </p>
          )}
        </div>
        <label className="grid gap-2 text-sm text-muted">
          <span>Type <span className="font-mono text-fg">delete</span> to confirm</span>
          <input ref={input} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" spellCheck={false} autoCapitalize="none"
            className={`h-10 rounded-lg border border-line bg-panel px-3 font-mono text-base text-fg md:text-sm ${focusRing}`} />
        </label>
        {error && <p role="alert" className="text-sm text-err-soft">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <button type="button" onClick={() => ref.current?.close()} disabled={busy}
            className={`h-10 rounded-lg px-4 text-sm text-muted transition-[color,transform] duration-150 hover:text-fg active:scale-[0.97] disabled:opacity-60 ${focusRing}`}>
            Cancel
          </button>
          <button type="submit" disabled={!armed || busy}
            className={`h-10 rounded-lg bg-err px-4 text-sm font-medium text-white transition-[filter,transform,opacity] duration-150 hover:brightness-110 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:brightness-100 disabled:active:scale-100 ${focusRing}`}>
            {busy ? "Deleting…" : "Delete my account"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
