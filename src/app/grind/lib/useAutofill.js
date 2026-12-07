"use client";
// The autofill flow both Log application forms share (board and Windows).
// A pasted link fills from, in order: a matching role on the board (instant), what the link itself
// says (hiring-system slug, LinkedIn/Instagram), then the posting page via /api/grind/peek.
// Nothing you typed yourself is ever overwritten (see applyFill).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { applyFill, buildIndex, fillFromRole, roleForLink } from "./autofill";
import { guessFromLink, normLink, validLink } from "./logForm";
import { peekLink } from "./applications";

const NAMES = { company: "company", role: "role", location: "location" };

export function useAutofill({ draft, setDraft, roles, apps }) {
  const index = useMemo(() => buildIndex(roles || [], apps || []), [roles, apps]);
  const auto = useRef(new Set());
  const lastLink = useRef("");
  const ctrl = useRef(null);
  const latest = useRef(draft);
  useEffect(() => { latest.current = draft; }, [draft]);
  // null | { state: "board" | "reading" | "done" | "none", keys?: string[] }
  const [reading, setReading] = useState(null);

  useEffect(() => () => ctrl.current?.abort(), []);

  const fill = useCallback((patch) => {
    setDraft((d) => {
      const r = applyFill(d, patch, auto.current);
      auto.current = r.auto; // the same result if React runs this twice
      return r.draft;
    });
  }, [setDraft]);

  /** Call when you type in a field yourself: autofill leaves it alone from then on. */
  const typed = useCallback((field) => auto.current.delete(field), []);

  const onLink = useCallback(async (raw) => {
    const link = normLink(raw);
    if (!link || link === lastLink.current) return;
    lastLink.current = link;
    ctrl.current?.abort();
    const board = roleForLink(index, link);
    if (board) {
      fill(fillFromRole(board));
      setReading({ state: "board" });
      return;
    }
    const g = guessFromLink(link);
    fill(g);
    if (!validLink(link) || g.source === "LinkedIn" || g.source === "Instagram") {
      setReading(null);
      return;
    }
    const c = new AbortController();
    ctrl.current = c;
    setReading({ state: "reading" });
    const found = await peekLink(link, c.signal);
    if (c.signal.aborted || lastLink.current !== link) return;
    // Name only the fields autofill ends up owning, not ones you'd already typed.
    const after = applyFill(latest.current, found, auto.current);
    const keys = Object.keys(found).filter((k) => NAMES[k] && after.auto.has(k) && after.draft[k] === found[k]);
    fill(found);
    setReading(keys.length ? { state: "done", keys } : Object.keys(found).length ? null : { state: "none" });
  }, [index, fill]);

  /** The link field changed by typing: forget the last read so a new paste reads again. */
  const linkEdited = useCallback((raw) => {
    if (normLink(raw) !== lastLink.current) setReading(null);
  }, []);

  const reset = useCallback(() => {
    ctrl.current?.abort();
    auto.current = new Set();
    lastLink.current = "";
    setReading(null);
  }, []);

  return { index, fill, typed, onLink, linkEdited, reset, reading };
}

/** The line under the Link field. */
export function readingText(reading) {
  if (!reading) return "";
  if (reading.state === "board") return "Filled from the board.";
  if (reading.state === "reading") return "Reading the posting…";
  if (reading.state === "done") {
    const k = reading.keys.map((x) => NAMES[x]);
    return `Filled ${k.length > 1 ? `${k.slice(0, -1).join(", ")} and ${k.at(-1)}` : k[0]} from the posting.`;
  }
  return "Couldn't read that page. Fill in the rest yourself.";
}
