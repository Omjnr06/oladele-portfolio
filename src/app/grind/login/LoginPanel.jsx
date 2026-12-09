"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { AnimatePresence, MotionConfig, m as motion, useReducedMotion } from "framer-motion";
import { authClient } from "@/lib/grind/auth-client";
import { Kbd } from "../components/Kbd";
import { GoogleMark, MailMark } from "./icons";
import { NAME } from "@/lib/grind/brand";

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const easeOut = [0.22, 1, 0.36, 1];
const easeIn = [0.55, 0, 1, 0.45];
const snap = { type: "spring", stiffness: 520, damping: 36 };
const COMMAND = "grind login";
const RESEND_AFTER = 30;

const MESSAGES = {
  INVITE_ONLY: `${NAME} is invite-only during the beta, and that email isn't on the list yet.`,
  INVALID_TOKEN: "That link expired or was already used. Links work once, for 5 minutes. Send a new one.",
  EXPIRED_TOKEN: "That link expired. Links work once, for 5 minutes. Send a new one.",
  access_denied: "Google sign-in was cancelled. Try again, or use an email link.",
  RATE_LIMITED: "Too many tries. Wait a few minutes, then try again.",
};
const describe = (code) => MESSAGES[code] || `Sign-in didn't finish (${code}). Try again.`;

const subscribePack = (cb) => {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-pack"] });
  return () => mo.disconnect();
};
const readPack = () => document.documentElement.dataset.pack || "modern";
const noPack = () => null;
const usePack = () => useSyncExternalStore(subscribePack, readPack, noPack);

function useTyped(text, enabled) {
  const [n, setN] = useState(enabled ? 0 : text.length);
  useEffect(() => {
    if (!enabled) { setN(text.length); return; }
    setN(0);
    let i = 0;
    const start = setTimeout(function tick() {
      i += 1;
      setN(i);
      if (i < text.length) t = setTimeout(tick, 28);
    }, 150);
    let t = start;
    return () => clearTimeout(t);
  }, [text, enabled]);
  return n;
}

function Option({ k, icon, primary, busy, onClick, children }) {
  return (
    <motion.button type="button" onClick={onClick} disabled={busy} whileTap={{ scale: 0.98 }} transition={snap}
      className={`group relative flex h-12 w-full items-center gap-3 rounded-md px-3 text-left text-sm transition-[background-color,border-color,color,box-shadow,transform] duration-150 disabled:pointer-events-none disabled:opacity-50 ${focusRing}
        ${primary ? "border border-line-strong bg-bright/[0.04] text-fg hover:border-accent/60 hover:bg-bright/[0.07]" : "border border-line text-fg/85 hover:border-accent/40 hover:bg-bright/[0.06] hover:text-fg"}
        paper:h-14 paper:rounded-none paper:font-sans paper:text-base
        ${primary ? "paper:border-2 paper:border-[color-mix(in_srgb,var(--color-fg)_70%,transparent)] paper:bg-[#fffdf8] paper:shadow-[2px_2px_0_color-mix(in_srgb,var(--color-fg)_70%,transparent)] paper:hover:shadow-[3px_3px_0_color-mix(in_srgb,var(--color-fg)_70%,transparent)] paper:hover:-translate-y-px" : "paper:border-2 paper:border-dashed paper:border-[color-mix(in_srgb,var(--color-fg)_40%,transparent)] paper:bg-transparent paper:hover:-translate-y-px paper:hover:border-solid paper:hover:border-[color-mix(in_srgb,var(--color-fg)_70%,transparent)] paper:hover:bg-[#fffdf8] paper:hover:shadow-[2px_2px_0_color-mix(in_srgb,var(--color-fg)_45%,transparent)]"}`}>
      <span className="paper:hidden"><Kbd>{k}</Kbd></span>
      <span className={`grid size-6 shrink-0 place-items-center transition-transform duration-150 motion-reduce:transition-none ${primary ? "group-hover:scale-110" : "group-hover:-rotate-[8deg] group-hover:scale-110"} motion-reduce:group-hover:rotate-0 motion-reduce:group-hover:scale-100`}>{icon}</span>
      <span className="truncate font-medium">{children}</span>
      <span aria-hidden className="ml-auto text-muted transition-[transform,color] duration-150 group-hover:translate-x-0.5 group-hover:text-accent motion-reduce:group-hover:translate-x-0 paper:font-hand paper:text-2xl paper:leading-none">→</span>
    </motion.button>
  );
}

export default function LoginPanel({ next, error, beta }) {
  const reduce = useReducedMotion();
  const pack = usePack();
  const paper = pack === "paper";
  const typed = useTyped(COMMAND, !reduce && !paper);
  const ready = typed >= COMMAND.length;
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
        if (e.key === "Escape" && emailOpen && !sentTo) setEmailOpen(false);
        return;
      }
      if (e.key === "g") { e.preventDefault(); google(); }
      else if (e.key === "e") { e.preventDefault(); setEmailOpen(true); inputRef.current?.focus(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [google, emailOpen, sentTo]);

  const cardMotion = !pack
    ? { animate: { opacity: 0 } }
    : paper
      ? { animate: { opacity: [0, 1], y: [-28, 0] }, transition: { opacity: { duration: 0.2 }, y: { type: "spring", stiffness: 210, damping: 20, mass: 0.9 } } }
      : { animate: { opacity: [0, 1], y: [8, 0], scale: [0.985, 1] }, transition: { duration: 0.32, ease: easeOut } };
  const options = {
    hidden: {},
    show: { transition: { staggerChildren: 0.06, delayChildren: paper ? 0.25 : 0.05 } },
  };
  const option = paper
    ? { hidden: { opacity: 0 }, show: { opacity: 1, transition: { duration: 0.22, ease: easeOut } } }
    : { hidden: { opacity: 0, y: 6 }, show: { opacity: 1, y: 0, transition: { duration: 0.22, ease: easeOut } } };

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-[calc(100dvh-7rem)] flex-col md:min-h-[calc(100dvh-8rem)]">
        <Link href="/grind" data-rule-text className={`inline-flex h-10 w-fit items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-muted transition-[color] duration-150 hover:text-accent ${focusRing} paper:font-hand paper:text-lg paper:normal-case paper:tracking-normal`}>
          <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
          Back to the board
        </Link>

        <div className="flex flex-1 items-center justify-center py-12">
          <div className="w-full max-w-lg">
          <motion.section initial={{ opacity: 0 }} {...cardMotion} aria-labelledby="login-title"
            className="paper-card paper-taped w-full overflow-hidden rounded-lg border border-line bg-panel shadow-[0_1px_2px_rgb(0_0_0/0.3),0_24px_64px_-24px_rgb(0_0_0/0.6)] paper:overflow-visible paper:rounded-none paper:border-[color-mix(in_srgb,var(--color-fg)_12%,transparent)] paper:bg-[#fffdf8] paper:shadow-[0_1px_2px_rgb(0_0_0/0.08),0_16px_40px_-16px_rgb(0_0_0/0.22)]">

            <div className="flex h-9 items-center gap-2 border-b border-line bg-panel-2 px-4 font-mono text-[11px] text-muted paper:hidden">
              <span>~/grind</span>
              <span className="ml-auto flex items-center gap-2">
                <svg aria-hidden width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
                login
              </span>
            </div>

            <div className="p-6 md:p-8">
              <p className="mb-2 hidden font-hand text-2xl leading-none text-accent-2 paper:block">so your list follows you</p>
              <h1 id="login-title" className="text-[clamp(1.75rem,4.5vw,2.25rem)] font-semibold leading-[1.1] tracking-[-0.03em]">Sign in to {NAME}</h1>
              <p className="mt-3 text-sm leading-relaxed text-fg/70 md:text-base">
                Track applications, flag your target companies, and pick up where you left off on any device.
              </p>

              <p className="mt-8 font-mono text-sm text-muted paper:hidden" aria-label={`guest@grind:~$ ${COMMAND}`}>
                <span className="text-accent-2">guest@grind</span>:~$ <span className="text-fg/85">{COMMAND.slice(0, typed)}</span>
                <span aria-hidden className={`ml-0.5 inline-block h-4 w-2 translate-y-0.5 bg-accent/80 ${ready ? "animate-pulse motion-reduce:animate-none" : ""}`} />
              </p>

              <motion.ul variants={options} initial="hidden" animate={ready || paper ? "show" : "hidden"} className="mt-4 grid gap-2 paper:mt-8 paper:gap-3">
                <motion.li variants={option} data-rule-text>
                  <Option k="g" primary busy={busy === "google"} onClick={google} icon={<GoogleMark />}>Continue with Google</Option>
                </motion.li>
                <motion.li variants={option} data-rule-text>
                  <Option k="e" busy={!!busy} onClick={() => setEmailOpen(true)} icon={<MailMark className="size-5 text-fg/80 paper:text-accent-2" />}>Email me a sign-in link</Option>
                </motion.li>
              </motion.ul>

              <AnimatePresence initial={false}>
                {emailOpen && (
                  <motion.form key="email" onSubmit={send} noValidate data-rule-text
                    initial={{ opacity: 0, y: paper ? 0 : -4 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.2, ease: easeOut } }} exit={{ opacity: 0, y: paper ? 0 : -4, transition: { duration: 0.14, ease: easeIn } }}
                    className="mt-4 flex items-center gap-2">
                    <label className="flex h-12 min-w-0 flex-1 items-center gap-2 paper:items-baseline rounded-md border border-line bg-ink/40 px-3 transition-[border-color] duration-150 focus-within:border-accent paper:rounded-none paper:border-0 paper:border-b-2 paper:border-dashed paper:bg-transparent paper:px-1">
                      <span className="shrink-0 font-mono text-sm text-muted paper:font-hand paper:text-xl">email ›</span>
                      <input ref={inputRef} type="email" name="email" value={email} onChange={(e) => setEmail(e.target.value)}
                        autoComplete="email" inputMode="email" spellCheck={false} maxLength={254} required aria-label="Email address"
                        placeholder="you@school.edu" disabled={busy === "email"}
                        className="h-11 min-w-0 flex-1 bg-transparent font-mono text-base text-fg caret-accent outline-none placeholder:text-muted/60 md:text-sm paper:font-sans" />
                    </label>
                    <motion.button type="submit" whileTap={{ scale: 0.97 }} transition={snap} disabled={!email.trim() || !!busy || wait > 0}
                      className={`h-12 shrink-0 rounded-md bg-accent px-4 text-sm font-medium tabular-nums text-on-accent transition-[filter,opacity] duration-150 hover:brightness-110 disabled:opacity-40 ${focusRing} paper:rounded-none paper:font-hand paper:text-xl`}>
                      {wait > 0 ? `${wait}s` : sentTo ? "Resend" : "Send link"}
                    </motion.button>
                  </motion.form>
                )}
              </AnimatePresence>

              <ol aria-live="polite" className="mt-4 grid gap-1 empty:hidden">
                <AnimatePresence initial={false}>
                  {lines.map((l) => (
                    <motion.li key={l.id} layout={paper ? false : "position"} initial={{ opacity: 0, x: paper ? 0 : -4 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.18, ease: easeOut }}
                      className={`font-mono text-[13px] leading-relaxed paper:font-sans paper:text-sm ${l.tone === "err" ? "text-err-soft paper:text-err" : l.tone === "ok" ? "text-fg/80" : "text-muted"}`}>
                      <span aria-hidden className="mr-2 text-muted paper:hidden">{l.tone === "err" ? "!" : "·"}</span>
                      {l.tone === "ok" ? <>{l.text.replace(/ ok$/, "")} <span className="text-accent">ok</span></> : l.text}
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ol>

              {sentTo && paper && (
                <div className="mt-6 flex items-end gap-3 text-accent">
                  <MailMark drawn className="size-9 text-accent-2" />
                  <div>
                    <p className="font-hand text-3xl leading-none">check your inbox!</p>
                    <svg aria-hidden viewBox="0 0 220 12" className="mt-1 h-3 w-48" fill="none">
                      <path className="pen-draw" pathLength="1" d="M2 8 C 50 2, 110 12, 218 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                  </div>
                </div>
              )}

              <p className="mt-8 border-t border-line pt-4 text-xs leading-relaxed text-muted paper:border-dashed">
                {beta ? "Invite-only during the beta. " : ""}No passwords: Google or a one-time email link. By continuing you agree to the{" "}
                <a href="/grind/terms" className="text-fg/80 underline decoration-line-strong underline-offset-2 hover:text-accent">Terms</a> and{" "}
                <a href="/grind/privacy" className="text-fg/80 underline decoration-line-strong underline-offset-2 hover:text-accent">Privacy policy</a>.
              </p>
            </div>
          </motion.section>
          </div>
        </div>
      </div>
    </MotionConfig>
  );
}
