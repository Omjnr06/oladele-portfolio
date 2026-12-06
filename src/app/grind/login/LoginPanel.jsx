"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, MotionConfig, m as motion } from "framer-motion";
import { authClient } from "@/lib/grind/auth-client";
import { Kbd } from "../components/Kbd";

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const enter = { duration: 0.18, ease: [0.22, 1, 0.36, 1] };
const RESEND_AFTER = 30;

const MESSAGES = {
  INVITE_ONLY: "Grind is invite only during the beta, and that email isn't on the list yet.",
  INVALID_TOKEN: "That link expired or was already used. Links work once, for 5 minutes. Send a new one.",
  EXPIRED_TOKEN: "That link expired. Links work once, for 5 minutes. Send a new one.",
  access_denied: "Google sign-in was cancelled. Try again, or use an email link.",
  RATE_LIMITED: "Too many tries. Wait a few minutes, then try again.",
};
const describe = (code) => MESSAGES[code] || `Sign-in didn't finish (${code}). Try again.`;

function CommandRow({ k, primary, busy, onClick, children }) {
  return (
    <button type="button" onClick={onClick} disabled={busy}
      className={`group flex h-11 w-full items-center gap-3 rounded-md px-3 text-left transition-[background-color,color,transform] duration-150 hover:bg-bright/5 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 ${focusRing}
        paper:h-12 paper:rounded-none paper:border-b paper:border-dashed paper:border-line paper:px-1 paper:font-sans paper:text-base paper:hover:bg-transparent
        ${primary ? "text-fg paper:text-accent" : "text-fg/80 hover:text-fg"}`}>
      <span className="paper:hidden"><Kbd>{k}</Kbd></span>
      <span aria-hidden className={`-ml-1 transition-[transform,opacity] duration-150 group-hover:translate-x-0.5 ${primary ? "text-accent" : "text-muted"} paper:hidden`}>›</span>
      <span aria-hidden className="hidden font-hand text-2xl leading-none text-accent-2 transition-transform duration-150 group-hover:translate-x-1 paper:inline">→</span>
      <span className="truncate">{children}</span>
    </button>
  );
}

export default function LoginPanel({ next, error, beta }) {
  const [emailOpen, setEmailOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(null);
  const [lines, setLines] = useState(() => (error ? [{ id: 0, text: describe(error), tone: "err" }] : []));
  const [sentTo, setSentTo] = useState(null);
  const [wait, setWait] = useState(0);
  const inputRef = useRef(null);
  const idRef = useRef(1);
  const errorURL = `/grind/login?next=${encodeURIComponent(next)}`;

  const say = useCallback((text, tone) => setLines((l) => [...l.slice(-3), { id: idRef.current++, text, tone }]), []);
  const patchLast = useCallback((text, tone) => setLines((l) => (l.length ? [...l.slice(0, -1), { ...l[l.length - 1], text, tone }] : l)), []);

  useEffect(() => {
    if (!wait) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  useEffect(() => { if (emailOpen) inputRef.current?.focus(); }, [emailOpen]);

  const google = useCallback(async () => {
    if (busy) return;
    setBusy("google");
    say("opening google…");
    const { error: err } = await authClient.signIn.social({ provider: "google", callbackURL: next, newUserCallbackURL: next, errorCallbackURL: errorURL });
    if (err) {
      setBusy(null);
      patchLast(err.status === 429 ? MESSAGES.RATE_LIMITED : describe(err.code || err.statusText || "unknown"), "err");
    }
  }, [busy, next, errorURL, say, patchLast]);

  const send = useCallback(async (e) => {
    e?.preventDefault();
    const to = email.trim();
    if (!to || busy || wait) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) { say("That doesn't look like an email address.", "err"); return; }
    setBusy("email");
    say(`sending link to ${to} …`);
    const { error: err } = await authClient.signIn.magicLink({ email: to, callbackURL: next, newUserCallbackURL: next, errorCallbackURL: errorURL });
    setBusy(null);
    if (err) { patchLast(err.status === 429 ? MESSAGES.RATE_LIMITED : describe(err.code || "unknown"), "err"); return; }
    patchLast(`sending link to ${to} … ok`, "ok");
    say("check your inbox. the link works once, for 5 minutes.");
    setSentTo(to);
    setWait(RESEND_AFTER);
  }, [email, busy, wait, next, errorURL, say, patchLast]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = e.target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
        if (e.key === "Escape" && emailOpen && !sentTo) { setEmailOpen(false); }
        return;
      }
      if (e.key === "g") { e.preventDefault(); google(); }
      else if (e.key === "e") { e.preventDefault(); setEmailOpen(true); inputRef.current?.focus(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [google, emailOpen, sentTo]);

  return (
    <MotionConfig reducedMotion="user">
      <Link href="/grind" className={`mb-12 inline-flex h-10 items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-muted transition-[color] duration-150 hover:text-accent ${focusRing} paper:font-hand paper:text-lg paper:normal-case paper:tracking-normal`}>
        <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
        Back to the board
      </Link>

      <motion.section initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        aria-labelledby="login-title"
        className="paper-card paper-taped max-w-xl rounded-lg border border-line bg-panel p-6 md:p-8 paper:rotate-[-0.6deg] paper:rounded-none paper:border-[color-mix(in_srgb,var(--color-fg)_12%,transparent)] paper:bg-[#fffdf8] paper:shadow-[0_1px_2px_rgb(0_0_0/0.08),0_12px_32px_-12px_rgb(0_0_0/0.18)]">
        <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.12em] text-accent paper:hidden">{"// grind · sign in"}</p>
        <p className="mb-2 hidden font-hand text-2xl leading-none text-accent-2 paper:block">so your list follows you</p>
        <h1 id="login-title" className="text-[clamp(2rem,5vw,2.5rem)] font-semibold leading-[1.1] tracking-[-0.03em]">Sign in to Grind</h1>
        <p className="mt-4 max-w-[52ch] text-base leading-relaxed text-fg/70">
          Track your applications, flag your target companies, and pick up where you left off on any device.
        </p>

        <div className="mt-8 font-mono text-sm">
          <p className="mb-2 px-3 text-muted paper:hidden">
            <span className="text-accent-2">guest@grind</span>:~$ <span className="text-fg/80">grind login</span>
          </p>
          <ul className="grid gap-1 paper:gap-0">
            <li><CommandRow k="g" primary busy={busy === "google"} onClick={google}>Continue with Google</CommandRow></li>
            <li><CommandRow k="e" busy={!!busy} onClick={() => setEmailOpen(true)}>Email me a sign-in link</CommandRow></li>
          </ul>

          <AnimatePresence initial={false}>
            {emailOpen && (
              <motion.form key="email" onSubmit={send} noValidate
                initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4, transition: { duration: 0.12, ease: [0.55, 0, 1, 0.45] } }} transition={enter}
                className="mt-4 flex items-center gap-2 px-3 paper:px-1">
                <label className="flex h-11 min-w-0 flex-1 items-center gap-2 border-b border-line focus-within:border-accent paper:border-dashed">
                  <span className="shrink-0 text-muted paper:font-hand paper:text-xl">email ›</span>
                  <input ref={inputRef} type="email" name="email" value={email} onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email" inputMode="email" spellCheck={false} maxLength={254} required aria-label="Email address"
                    placeholder="you@school.edu" disabled={busy === "email"}
                    className="h-11 min-w-0 flex-1 bg-transparent text-base text-fg caret-accent outline-none placeholder:text-muted/60 md:text-sm paper:font-sans" />
                </label>
                <button type="submit" disabled={!email.trim() || !!busy || wait > 0}
                  className={`h-11 shrink-0 rounded-md bg-accent px-4 text-sm font-medium text-on-accent transition-[filter,transform,opacity] duration-150 hover:brightness-110 active:scale-[0.97] disabled:opacity-40 ${focusRing} paper:rounded-none paper:font-hand paper:text-xl`}>
                  {wait > 0 ? `resend in ${wait}s` : sentTo ? "Resend link" : "Send link"}
                </button>
              </motion.form>
            )}
          </AnimatePresence>

          <ol aria-live="polite" className="mt-4 grid gap-1 px-3 empty:hidden paper:px-1">
            <AnimatePresence initial={false}>
              {lines.map((l) => (
                <motion.li key={l.id} layout="position" initial={{ opacity: 0, x: -4 }} animate={{ opacity: 1, x: 0 }} transition={enter}
                  className={`text-[13px] leading-relaxed paper:font-sans paper:text-sm ${l.tone === "err" ? "text-err-soft" : l.tone === "ok" ? "text-fg/80" : "text-muted"}`}>
                  <span aria-hidden className="mr-2 text-muted paper:hidden">{l.tone === "err" ? "!" : "·"}</span>
                  {l.tone === "ok" ? <>{l.text.replace(/ ok$/, "")} <span className="text-accent">ok</span></> : l.text}
                </motion.li>
              ))}
            </AnimatePresence>
          </ol>

          {sentTo && (
            <div className="mt-6 hidden px-1 paper:block">
              <p className="font-hand text-3xl leading-none text-accent">check your inbox!</p>
              <svg aria-hidden viewBox="0 0 220 12" className="mt-1 h-3 w-56 text-accent" fill="none">
                <path className="pen-draw" pathLength="1" d="M2 8 C 50 2, 110 12, 218 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </div>
          )}
        </div>

        <p className="mt-8 border-t border-line pt-4 text-xs leading-relaxed text-muted paper:border-dashed">
          {beta ? "Invite-only during the beta. " : ""}No passwords: Google or a one-time email link. We keep your email, name, settings and applications, nothing else.
        </p>
      </motion.section>
    </MotionConfig>
  );
}
