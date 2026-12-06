// How far (px) each line of text on a paper page or card sits from its ruled line.
// Same measurement as components/paper/RuleSnap: the first rendered text's real baseline.
export function ruleMisses(page, root) {
  return page.evaluate((rootSel) => {
    const RULE = 32;
    const LIFT = 2;
    const PAGES = ".paper-page, .paper-card";
    const TEXT = "p, li, h1, h2, h3, h4, dt, dd, blockquote, [data-rule-text]";
    const ascents = new Map();
    const ascent = (cs) => {
      const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      if (!ascents.has(font)) {
        const ctx = document.createElement("canvas").getContext("2d");
        ctx.font = font;
        ascents.set(font, ctx.measureText("Hg").fontBoundingBoxAscent);
      }
      return ascents.get(font);
    };
    const baseline = (el) => {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
        acceptNode: (n) => (n.textContent.trim() && !n.parentElement.closest("svg, [aria-hidden='true'], .sr-only") ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP),
      });
      const range = document.createRange();
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        range.selectNodeContents(node);
        const rect = range.getClientRects()[0];
        if (rect) return rect.top + ascent(getComputedStyle(node.parentElement));
      }
      return null;
    };
    const root = document.querySelector(rootSel);
    return [...root.querySelectorAll(TEXT)]
      .filter((el) => el.getClientRects().length && !el.parentElement.closest(TEXT) && !el.closest("[data-no-rule], [aria-hidden='true']"))
      .map((el) => {
        const sheet = el.parentElement.closest(PAGES);
        const line = sheet.getBoundingClientRect().top + (parseFloat(getComputedStyle(sheet).getPropertyValue("--rule-top")) || 96) + RULE - 1;
        const b = baseline(el);
        if (b == null) return null;
        const miss = (((line - (b + LIFT)) % RULE) + RULE) % RULE;
        return { text: el.textContent.trim().replace(/\s+/g, " ").slice(0, 40), off: Math.round(Math.min(miss, RULE - miss) * 10) / 10 };
      })
      .filter(Boolean);
  }, root);
}
