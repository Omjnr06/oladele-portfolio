"use client";
import { useEffect } from "react";
import { PAGE_EVENT } from "@/lib/events";
import { usePrefs } from "@/lib/prefs";

const RULE = 32;
const LIFT = 2;
const TEXT = ":is(p, li, h1, h2, h3, h4, dt, dd, blockquote, [data-rule-text])";
// [data-rule-text]: any other element (a label, a link, a row) whose first line of text should sit
// on a rule. Its baseline is measured from the text actually rendered, so it works for flex rows,
// links with icons and mixed fonts, where the paragraph formula below can't know the layout.
const PAGES = ".paper-page, .paper-card";
const SKIP = ".paper-sheet, .paper-print, .paper-fig, [data-no-rule]";
const metrics = new Map();

function ascent(cs) {
  const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  if (!metrics.has(font)) {
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.font = font;
    const m = ctx.measureText("Hg");
    metrics.set(font, [m.fontBoundingBoxAscent, m.fontBoundingBoxDescent]);
  }
  return metrics.get(font);
}

// The real baseline of an element's first line of text, in page coordinates.
function firstBaseline(el) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.textContent.trim() && !n.parentElement.closest("svg, [aria-hidden='true'], .sr-only") ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP),
  });
  const range = document.createRange();
  // the first text that's actually rendered (skips copies hidden in this look)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    range.selectNodeContents(node);
    const rect = range.getClientRects()[0];
    if (rect) return rect.top + ascent(getComputedStyle(node.parentElement))[0];
  }
  return null;
}

// How far an entrance animation still running on the element or its ancestors inside the page has
// yet to move it (.rise-in slides text up 20px over 0.5s). A fast browser can snap mid-slide; snapping
// to that moving position leaves the text off the rules once it settles. Only finite animations of
// transform/translate count, measured against their last keyframe, so permanent tilts and offsets
// (a rotated card, a lifted button) and looping motion are left alone.
const dy = (t, tr) => {
  let y = 0;
  try {
    if (t && t !== "none") y += new DOMMatrixReadOnly(t).m42;
  } catch {
    /* a transform in relative units (%, em): treat as no move */
  }
  if (tr && tr !== "none") y += parseFloat(String(tr).split(" ")[1] || "0") || 0;
  return y;
};

function unsettled(el, page) {
  let y = 0;
  for (let e = el; e && e !== page; e = e.parentElement) {
    for (const a of e.getAnimations?.() ?? []) {
      if (a.playState === "finished" || a.effect?.getTiming?.().iterations === Infinity) continue;
      const frames = a.effect?.getKeyframes?.() ?? [];
      if (!frames.some((f) => "transform" in f || "translate" in f)) continue;
      const cs = getComputedStyle(e);
      const last = frames[frames.length - 1];
      y += dy(cs.transform, cs.translate) - dy(last.transform, last.translate);
      break;
    }
  }
  return y;
}

// The vertical zoom on a page from its own and its ancestors' transforms (the route entrance,
// .page-enter, zooms the whole page in from ~92%). Everything inside, rules included, is scaled by
// it, so measured distances are divided by it to snap in the page's real px. Rotation doesn't count
// (a tilted card isn't zoomed): scaleY is the length of the matrix's y column.
function zoom(page) {
  let s = 1;
  for (let e = page; e && e !== document.documentElement; e = e.parentElement) {
    const cs = getComputedStyle(e);
    try {
      if (cs.transform && cs.transform !== "none") {
        const m = new DOMMatrixReadOnly(cs.transform);
        s *= Math.hypot(m.c, m.d);
      }
    } catch {
      /* unparseable: leave the zoom as is */
    }
    if (cs.scale && cs.scale !== "none") {
      const parts = cs.scale.split(" ").map(parseFloat);
      s *= parts[1] ?? parts[0];
    }
  }
  return s > 0.05 ? s : 1;
}

function floating(el, page) {
  for (let e = el; e && e !== page; e = e.parentElement) {
    const p = getComputedStyle(e).position;
    if (p === "absolute" || p === "fixed") return true;
  }
  return false;
}

function reset() {
  document.querySelectorAll("[data-snapped]").forEach((el) => {
    el.style.marginTop = el.dataset.snapM ?? "";
    el.style.paddingTop = el.dataset.snapP ?? "";
    delete el.dataset.snapped;
    delete el.dataset.snapM;
    delete el.dataset.snapP;
  });
}

function offset(page) {
  const top = parseFloat(getComputedStyle(page).getPropertyValue("--rule-top")) || 96;
  return top + RULE - 1;
}

function snapPage(page) {
  const line = offset(page);
  const z = zoom(page);
  const items = [...page.querySelectorAll(`${TEXT}, [data-rule-box], [data-rule-lead]`)].filter((el) => {
    const skip = el.closest(SKIP);
    return !(skip && page.contains(skip)) && el.parentElement.closest(PAGES) === page && !el.parentElement.closest(TEXT);
  });
  for (const el of items) {
    if (!el.getClientRects().length || floating(el, page)) continue;
    const box = el.hasAttribute("data-rule-box");
    const measured = el.hasAttribute("data-rule-text");
    const m = el.hasAttribute("data-rule-lead") ? el.querySelector(TEXT) : el;
    if (!m) continue;
    const cs = getComputedStyle(el);
    let target = 0;
    if (measured) {
      const b = firstBaseline(el);
      if (b == null) continue;
      target = (b - m.getBoundingClientRect().top) / z + LIFT;
    } else if (!box) {
      const ms = getComputedStyle(m);
      const lh = parseFloat(ms.lineHeight);
      if (!lh) continue;
      const [a, d] = ascent(ms);
      target = parseFloat(ms.paddingTop) + parseFloat(ms.borderTopWidth) + (lh - (a + d)) / 2 + a + LIFT;
    }
    const shift = unsettled(m, page);
    const at = () => (m.getBoundingClientRect().top - page.getBoundingClientRect().top) / z - shift + target;
    const delta = (((line - at()) % RULE) + RULE) % RULE;
    if (delta < 0.5 || delta > RULE - 0.5) continue;
    el.dataset.snapM = el.style.marginTop;
    el.dataset.snapP = el.style.paddingTop;
    el.dataset.snapped = "";
    el.style.marginTop = `${parseFloat(cs.marginTop) + delta}px`;
    const miss = (((line - at()) % RULE) + RULE) % RULE;
    if (miss > 0.5 && miss < RULE - 0.5) {
      el.style.marginTop = el.dataset.snapM;
      el.style.paddingTop = `${parseFloat(cs.paddingTop) + delta}px`;
    }
  }
}

function run() {
  reset();
  if (document.documentElement.dataset.pack !== "paper") return;
  [...document.querySelectorAll(PAGES)].reverse().forEach(snapPage);
}

export default function RuleSnap() {
  const { pack } = usePrefs();

  useEffect(() => {
    if (pack !== "paper") {
      reset();
      return;
    }
    let frame = 0;
    const soon = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(run);
    };
    const ro = new ResizeObserver(soon);
    const watch = () => {
      ro.disconnect();
      document.querySelectorAll(PAGES).forEach((p) => ro.observe(p));
    };
    const onPage = () => {
      run();
      watch();
    };
    onPage();
    document.fonts?.ready.then(soon);
    window.addEventListener(PAGE_EVENT, onPage);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      window.removeEventListener(PAGE_EVENT, onPage);
      reset();
    };
  }, [pack]);

  return null;
}
