"use client";
import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { PICK_TRACKS_EVENT } from "../lib/filters";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, m as motion } from "framer-motion";
import { DeleteAccount } from "./DeleteAccount";
import { authClient } from "@/lib/grind/auth-client";
import WrittenName from "../../components/paper/WrittenName";
import TypedText from "../../components/TypedText";
import { firstName, initials, maskEmail } from "../lib/me";

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const spring = { type: "spring", stiffness: 550, damping: 38, mass: 0.8 };
const TABS = [
  { id: "board", label: "Board", href: "/grind/board" },
  { id: "applications", label: "Applications", href: "/grind/applications" },
];

function AccountChip({ account }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const wrap = useRef(null);
  const btn = useRef(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const away = (e) => !wrap.current?.contains(e.target) && setOpen(false);
    const esc = (e) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      btn.current?.focus();
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const signOut = async () => {
    setBusy(true);
    await authClient.signOut().catch(() => {});
    setOpen(false);
    router.push("/grind");
    router.refresh();
  };

  return (
    <div ref={wrap} className="relative">
      <button ref={btn} type="button" aria-haspopup="true" aria-expanded={open} aria-controls={menuId} onClick={() => setOpen((o) => !o)}
        aria-label={`Account: ${firstName(account)}`}
        className={`flex size-10 items-center justify-center rounded-full border border-accent-2/40 bg-accent-2/10 font-mono text-xs font-medium text-accent-2-200 transition-[background-color,transform] duration-150 hover:bg-accent-2/20 active:scale-[0.97] ${focusRing}`}>
        {initials(account)}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div id={menuId} key="menu"
            initial={{ opacity: 0, y: -4, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1, transition: spring }}
            exit={{ opacity: 0, y: -4, transition: { duration: 0.12, ease: "easeIn" } }}
            className="absolute right-0 top-full z-40 mt-2 w-64 origin-top-right rounded-[10px] border border-line-strong bg-panel-2 p-2 shadow-[0_1px_2px_rgb(0_0_0/.3),0_8px_24px_-4px_rgb(0_0_0/.5)]">
            <p className="px-2 pb-2 pt-1 text-sm text-fg">
              {account.name || firstName(account)}
              {account.role === "owner" && <span className="ml-2 font-mono text-[11px] text-accent">owner</span>}
            </p>
            <p className="px-2 pb-2 font-mono text-xs text-muted">{maskEmail(account.email)}</p>
            <div className="border-t border-line pt-2">
              <Link href="/grind/board?pick=tracks"
                onClick={(e) => {
                  setOpen(false);
                  // Already on the board: open the card in place (a same-page link wouldn't remount it).
                  if (window.location.pathname === "/grind/board") {
                    e.preventDefault();
                    window.dispatchEvent(new Event(PICK_TRACKS_EVENT));
                  }
                }}
                className={`flex h-10 w-full items-center rounded-md px-2 text-left text-sm text-fg/85 transition-[background-color,color] duration-150 hover:bg-bright/[0.06] hover:text-fg ${focusRing}`}>
                Your tracks
              </Link>
              <button type="button" onClick={signOut} disabled={busy}
                className={`flex h-10 w-full items-center rounded-md px-2 text-left text-sm text-fg/85 transition-[background-color,color] duration-150 hover:bg-bright/[0.06] hover:text-fg disabled:opacity-60 ${focusRing}`}>
                {busy ? "Signing out…" : "Sign out"}
              </button>
              {account.role !== "owner" && (
                <button type="button" onClick={() => { setOpen(false); setDeleting(true); }}
                  className={`flex h-10 w-full items-center rounded-md px-2 text-left text-sm text-muted transition-[background-color,color] duration-150 hover:bg-err/10 hover:text-err-soft ${focusRing}`}>
                  Delete my account…
                </button>
              )}
            </div>
            <p className="flex gap-4 border-t border-line px-2 pb-1 pt-2 text-xs text-muted">
              <Link href="/grind/privacy" className={`transition-[color] duration-150 hover:text-fg ${focusRing}`}>Privacy</Link>
              <Link href="/grind/terms" className={`transition-[color] duration-150 hover:text-fg ${focusRing}`}>Terms</Link>
            </p>
          </motion.div>
        )}
      </AnimatePresence>
      {deleting && <DeleteAccount onClose={() => { setDeleting(false); btn.current?.focus(); }} />}
    </div>
  );
}

/** Top of every Grind page: back link, the greeting + account (or Sign in), and the page tabs. */
export function GrindHeader({ account, canSignIn }) {
  const path = usePathname() || "/grind";
  const active = path.startsWith("/grind/applications") ? "applications" : "board";
  const next = path;
  const hi = account ? firstName(account) : "";
  return (
    <div className="mb-10">
      <div className="mb-8 flex min-h-10 items-center justify-between gap-4">
        <Link href="/projects" className={`inline-flex h-10 items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-muted transition-[color] duration-150 hover:text-accent ${focusRing}`}>
          <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
          Back to projects
        </Link>
        {account ? (
          <div className="flex items-center gap-4">
            <span className="hidden sm:block">
              <WrittenName as="span" text={`Hi ${hi}`} look="hidden paper:block text-[28px] text-accent-2" />
              <span className="font-mono text-sm text-accent-2-300 paper:hidden">
                <TypedText text={`hi, ${hi.toLowerCase()}`} />
              </span>
            </span>
            <AccountChip account={account} />
          </div>
        ) : canSignIn ? (
          <Link href={`/grind/login?next=${encodeURIComponent(next)}`}
            className={`flex h-10 items-center rounded-lg border border-line px-4 text-sm text-fg/85 transition-[border-color,color,transform] duration-150 hover:border-line-strong hover:text-fg active:scale-[0.97] ${focusRing}`}>
            Sign in
          </Link>
        ) : null}
      </div>

      {!account && <WrittenName className="mb-10" />}

      {account && (
        <nav aria-label="Grind" className="inline-flex gap-1 rounded-lg border border-line bg-panel p-1">
          {TABS.map((t) => {
            const on = t.id === active;
            return (
              <Link key={t.id} href={t.href} aria-current={on ? "page" : undefined}
                className={`relative flex h-8 items-center rounded-md px-3 text-sm font-medium transition-[color,transform] duration-150 active:scale-[0.97] ${focusRing} ${on ? "text-ink" : "text-muted hover:text-fg"}`}>
                {on && <motion.span layoutId="grind-tab" className="absolute inset-0 rounded-md bg-accent" transition={spring} />}
                <span className="relative">{t.label}</span>
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}
