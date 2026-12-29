import { test, expect } from "@playwright/test";
import { watchErrors } from "../routes.mjs";
import { show, acts, cues, scenes, booth, cast, greenRoom, ROOMS } from "../../src/content/grandTheatre/index.js";

// The Grand Theatre show is hidden until show.published is true. A normal build must 404 it and
// nothing may link to it. A build made with THEATRE_PREVIEW=1 renders it (run this spec with the
// same variable set so it knows which mode it's testing).
const SHOW = `/projects/${show.slug}`;
const STUDY = `${SHOW}/case-study`;
const preview = show.published || process.env.THEATRE_PREVIEW === "1";

test.describe("grand theatre while hidden", () => {
  test.skip(preview, "this build shows the theatre");

  test("both routes 404", async ({ page }) => {
    for (const path of [SHOW, STUDY]) {
      const res = await page.goto(path);
      expect(res.status(), path).toBe(404);
    }
  });

  test("nothing on the site points at it", async ({ page, request }) => {
    const index = await (await request.get("/palette-index.json")).text();
    expect(index).not.toContain(show.slug);
    for (const path of ["/", "/projects", "/resume"]) {
      await page.goto(path);
      await expect(page.locator(`a[href*="${show.slug}"]`)).toHaveCount(0);
    }
  });
});

test.describe("grand theatre preview", () => {
  test.skip(!preview, "build with THEATRE_PREVIEW=1 to test the page itself");

  test("the show renders every room, act and cue from content", async ({ page }) => {
    const errors = watchErrors(page);
    const supabase = [];
    page.on("request", (r) => /supabase\.co/.test(r.url()) && supabase.push(r.url()));
    await page.goto(SHOW);
    for (const r of ROOMS) await expect(page.locator(`#${r.id}`)).toBeAttached();
    for (const a of acts) await expect(page.locator(`#act-${a.id} h2`).first()).toContainText(a.title);
    await expect(page.locator('[id^="decision-"]')).toHaveCount(cues.length);
    if (!show.published) await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    expect(supabase, "no Supabase media on load").toEqual([]);
    expect(errors).toEqual([]);
  });

  test("the room nav jumps to a room and marks it current", async ({ page }) => {
    await page.goto(SHOW);
    await page.locator("#gt-nav-decisions").click();
    await expect(page.locator("#decisions")).toBeInViewport();
    await expect(page.locator("#gt-nav-decisions")).toHaveAttribute("aria-current", "true");
  });

  test("reduced motion shows the lobby and stage without the scroll sequence", async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce" });
    const page = await ctx.newPage();
    await page.goto(SHOW);
    await expect(page.locator(".gt-marquee")).toBeInViewport();
    await expect(page.locator(".gt-curtain")).toHaveCount(0);
    await ctx.close();
  });

  test("intermissions count the decisions, and no clip loads until its scene is on stage", async ({ page }) => {
    const mp4 = [];
    page.on("request", (r) => /\.mp4/.test(r.url()) && mp4.push(r.url()));
    await page.goto(SHOW);
    for (const a of acts.filter((x) => x.status === "done" && x.intermission)) await expect(page.locator(`#intermission-${a.id}`)).toBeAttached();
    const last = acts.filter((x) => x.status === "done" && x.intermission?.some((s) => s.value === "decisions")).at(-1);
    if (last) await expect(page.locator(`#intermission-${last.id} .gt-odo .sr-only`, { hasText: new RegExp(`^${cues.length}$`) })).toBeAttached();
    expect(mp4, "no video on load").toEqual([]);
  });

  test("a scene opens its Notes with the decision behind it, and Escape closes it", async ({ page }) => {
    const scene = scenes.find((s) => s.more && s.onStage !== false);
    await page.goto(`${SHOW}#scene-${scene.id}`);
    await page.waitForTimeout(1500);
    await page.locator(".gt-scene:not([inert]) .gt-more").first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    if (scene.cue) await expect(page.getByRole("dialog")).toContainText(cues.find((c) => c.id === scene.cue).call);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("each act's setlist lists only its on-stage scenes and jumps straight to one", async ({ page }) => {
    const act = acts.find((a) => scenes.filter((s) => s.act === a.id && s.onStage !== false).length > 2);
    const onStage = scenes.filter((s) => s.act === act.id && s.onStage !== false).sort((a, b) => a.date.localeCompare(b.date));
    const last = onStage.at(-1);
    await page.goto(`${SHOW}#scene-${onStage[0].id}`);
    await page.waitForTimeout(800);
    const items = page.locator(`[aria-label="Scenes in Act ${act.number}"] button`);
    await expect(items).toHaveCount(onStage.length);
    for (const s of scenes.filter((x) => x.onStage === false)) await expect(page.locator(`#scene-${s.id}`)).toHaveCount(0);
    await items.last().click();
    await expect(items.last()).toHaveAttribute("aria-current", "step");
    await expect(page.locator(".gt-scene:not([inert])").filter({ hasText: last.title })).toBeVisible();
  });

  test("a hash deep link lands on that decision, with its call in the spotlight", async ({ page }) => {
    await page.goto(`${SHOW}#decision-apis-for-facts`);
    await expect(page.locator("#decision-apis-for-facts")).toBeInViewport();
    await expect(page.locator("#decision-apis-for-facts")).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("#gt-decision-panel")).toContainText(cues.find((c) => c.id === "apis-for-facts").call);
  });

  test("the cue strip brings any decision on by click, arrows and the step buttons", async ({ page }) => {
    await page.goto(`${SHOW}#decisions`);
    const panel = page.locator("#gt-decision-panel");
    await expect(panel).toContainText(cues[0].call);
    await page.locator(`#decision-${cues[5].id}`).click();
    await expect(panel).toContainText(cues[5].call);
    await expect(page).toHaveURL(new RegExp(`#decision-${cues[5].id}$`));
    await page.keyboard.press("ArrowRight");
    await expect(panel).toContainText(cues[6].call);
    await expect(page.locator(`#decision-${cues[6].id}`)).toBeFocused();
    await page.getByRole("button", { name: "Previous decision" }).click();
    await expect(panel).toContainText(cues[5].call);
  });

  test("the Booth's faders switch exhibits by click and keyboard, and keep it in the URL", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(`${SHOW}#booth`);
    const fader = (id) => page.locator(`#gt-fader-${id}`);
    for (const b of booth) await expect(page.locator(`#gt-exhibit-${b.id}`)).toBeAttached();
    await expect(fader(booth[0].id)).toHaveAttribute("aria-selected", "true");
    await fader("schema").click();
    await expect(fader("schema")).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("#gt-exhibit-schema")).toBeVisible();
    await expect(page.locator(`#gt-exhibit-${booth[0].id}`)).toBeHidden();
    await expect(page).toHaveURL(/#booth-schema$/);
    await page.keyboard.press("ArrowRight");
    const next = booth[booth.findIndex((b) => b.id === "schema") + 1].id;
    await expect(fader(next)).toHaveAttribute("aria-selected", "true");
    await expect(fader(next)).toBeFocused();
    // The schema switch shows the older version's tables.
    await fader("schema").click();
    await page.locator("#gt-exhibit-schema .gt-seg button").first().click();
    await expect(page.locator("#gt-exhibit-schema .gt-chip", { hasText: "entry_details" })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("a decision's link opens its exhibit in Tech, and Back returns to the decision", async ({ page }) => {
    await page.goto(`${SHOW}#decision-confidence-tags`);
    await page.locator("#decisions a[href='#booth-confidence-tags']").click();
    await expect(page.locator("#gt-fader-confidence-tags")).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("#gt-exhibit-confidence-tags")).toBeInViewport();
    await page.getByRole("button", { name: "Back to where you were" }).click();
    await expect(page.locator("#decision-confidence-tags")).toBeInViewport();
    await expect(page.getByRole("button", { name: "Back to where you were" })).toHaveCount(0);
  });

  test("an exhibit's decisions open in place without leaving Tech", async ({ page }) => {
    await page.goto(`${SHOW}#booth-intake-pipeline`);
    const first = booth.find((b) => b.id === "intake-pipeline").cues[0];
    const why = cues.find((c) => c.id === first).why;
    const panel = page.locator("#gt-exhibit-intake-pipeline");
    await expect(panel.getByText(why)).toBeHidden();
    await panel.locator(".gt-why summary").first().click();
    await expect(panel.getByText(why)).toBeVisible();
    await expect(page).toHaveURL(/#booth-intake-pipeline$/);
  });

  test("dragging a fader up takes the board", async ({ page, isMobile }) => {
    test.skip(isMobile, "mouse drag; touch uses the same pointer events");
    await page.goto(`${SHOW}#booth`);
    const rail = page.locator("#gt-fader-schema .gt-fader-rail");
    await rail.scrollIntoViewIfNeeded();
    const box = await rail.boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height - 12;
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (let i = 1; i <= 8; i++) await page.mouse.move(x, y - i * 10);
    await page.mouse.up();
    await expect(page.locator("#gt-fader-schema")).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("#gt-exhibit-schema")).toBeVisible();
  });

  test("a Booth deep link lands on that exhibit", async ({ page }) => {
    await page.goto(`${SHOW}#booth-monorepo-ci`);
    await expect(page.locator("#gt-fader-monorepo-ci")).toHaveAttribute("aria-selected", "true");
    await expect(page.locator(".gt-board")).toBeInViewport();
  });

  test("Deploy: scrolling plays the walk-through both ways, then journeys and piece cards take over", async ({ page }) => {
    const errors = watchErrors(page);
    const d = booth.find((b) => b.id === "deploy").diagram;
    const [use, receipt] = d.scroll.map((id) => d.journeys.find((j) => j.id === id));
    const steps = [...use.steps, ...receipt.steps];
    await page.goto(`${SHOW}#booth-deploy`);
    const ex = page.locator("#gt-exhibit-deploy");
    await expect(ex.locator(".gt-sys-heading")).toHaveText(d.heading);
    const caption = ex.locator(".gt-sys-caption");
    // Scroll to a point in the walk-through: the title card, or the middle of step n (0-based).
    const at = (p) => page.evaluate((p) => {
      const el = document.querySelector(".gt-sys-track");
      window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top + p * (el.offsetHeight - innerHeight), behavior: "instant" });
    }, p);
    const stepAt = (n) => 0.06 + (n + 0.7) * (0.87 / steps.length); // INTRO + a step, mostly drawn
    await at(0);
    await expect(ex.locator(".gt-sys-pin")).toHaveCSS("position", "sticky");
    await expect(caption).toHaveText(d.scrollIntro);
    await expect.poll(() => ex.locator(".gt-sys-title").evaluate((el) => Number(getComputedStyle(el).opacity))).toBeGreaterThan(0.5);
    // Forwards into the receipt: its caption, and the camera has moved in.
    const r3 = use.steps.length + 2;
    await at(stepAt(r3));
    await expect(caption).toHaveText(steps[r3].text);
    await expect.poll(() => ex.locator(".gt-sys-cam").evaluate((el) => el.style.transform)).toContain("scale(");
    // Back to the first journey: the receipt's arrows empty again.
    await at(stepAt(1));
    await expect(caption).toHaveText(steps[1].text);
    const pickUp = receipt.steps[1].edges[0];
    await expect.poll(() => ex.locator(".gt-sys-ink").nth(d.edges.findIndex((e) => `${e.from}>${e.to}` === pickUp)).evaluate((el) => Number(el.style.strokeDashoffset))).toBe(1);
    // A journey button during the walk-through scrolls to its part of it.
    await ex.getByRole("button", { name: receipt.label }).click();
    await expect(caption).toHaveText(receipt.steps[0].text, { timeout: 8000 });
    // At the end: the receipt's whole route stays lit, and it's handed over to the timed mode.
    await at(1);
    await expect(ex.locator(".gt-sys-edge[data-on]")).toHaveCount(new Set(receipt.steps.flatMap((s) => s.edges)).size);
    // A piece opens its card (with what it replaced) and pulls the camera back; Escape closes it.
    const db = d.nodes.find((n) => n.id === "db");
    await ex.getByRole("button", { name: new RegExp(`^${db.name}:`) }).click();
    await expect(ex.locator(".gt-sys-card")).toContainText(db.does);
    await expect(ex.locator(".gt-sys-card")).toContainText(`Replaced ${db.was}`);
    await expect(ex.locator(".gt-sys-cam")).toHaveAttribute("style", /transform: none/);
    await page.keyboard.press("Escape");
    await expect(ex.locator(".gt-sys-card")).toHaveCount(0);
    // A journey the walk-through doesn't cover plays on its timer, camera and all.
    await ex.getByRole("button", { name: "Shipping code" }).click();
    await expect(ex.locator(".gt-sys-zone-code[data-on]")).toHaveCount(1, { timeout: 8000 });
    await expect.poll(() => ex.locator(".gt-sys-cam").evaluate((el) => el.style.transform)).toContain("scale(");
    expect(errors).toEqual([]);
  });

  test("Deploy with reduced motion: no pin, and a journey lights its whole route at once", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const errors = watchErrors(page);
    const d = booth.find((b) => b.id === "deploy").diagram;
    const receipt = d.journeys.find((j) => j.id === "receipt");
    await page.goto(`${SHOW}#booth-deploy`);
    const ex = page.locator("#gt-exhibit-deploy");
    await expect(ex.locator(".gt-sys-pin")).toHaveCount(0);
    await expect(ex.locator(".gt-sys-title")).toHaveCount(0);
    await expect(ex.locator(".gt-sys-caption")).toHaveText(d.idle);
    await ex.getByRole("button", { name: receipt.label }).click();
    await expect(ex.locator(".gt-sys-caption")).toHaveText(receipt.steps.at(-1).text);
    await expect(ex.locator(".gt-sys-edge[data-on]")).toHaveCount(new Set(receipt.steps.flatMap((s) => s.edges)).size);
    expect(errors).toEqual([]);
  });

  test("the Green Room's photos are all served", async ({ page }) => {
    await page.goto(`${SHOW}#green-room`);
    for (const g of greenRoom.filter((x) => x.kind === "photo")) {
      const base = g.src.replace("-1920.webp", "");
      await expect(page.locator(`#green-room img[srcset*="${base}"], #green-room img[src*="${base}"]`), g.id).not.toHaveCount(0);
      for (const w of [640, 1280, 1920]) expect((await page.request.get(`${base}-${w}.webp`)).status(), `${g.id} at ${w}px`).toBe(200);
    }
  });

  test("every room is built: nothing says it's still in rehearsal", async ({ page }) => {
    await page.goto(SHOW);
    await expect(page.getByText("In rehearsal")).toHaveCount(0);
  });

  test("the Green Room pegs up every photo and clip, and clips wait until they're on screen", async ({ page }) => {
    const errors = watchErrors(page);
    const mp4 = [];
    page.on("request", (r) => /\.mp4/.test(r.url()) && mp4.push(r.url()));
    await page.goto(`${SHOW}#green-room`);
    await expect(page.locator("#green-room .gt-polaroid")).toHaveCount(greenRoom.length);
    for (const g of greenRoom) await expect(page.locator("#green-room").getByText(g.caption)).toBeAttached();
    const clip = greenRoom.find((g) => g.kind === "clip");
    if (clip) expect(mp4.filter((u) => u.includes(clip.loop)).length, "clips far off screen stay unloaded").toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });

  test("the Curtain Call credits everyone, shows their reviews, and offers one way on", async ({ page }) => {
    await page.goto(`${SHOW}#curtain-call`);
    const call = page.locator("#curtain-call");
    for (const p of cast) await expect(call.getByText(p.name, { exact: true })).toBeAttached();
    for (const p of cast.filter((x) => x.review)) await expect(call.getByText(p.review)).toBeAttached();
    await expect(call.locator(".gt-masks")).toHaveCount(1);
    await expect(call.locator(".gt-cta")).toHaveCount(1);
    await expect(call.locator(".gt-cta")).toHaveAttribute("href", STUDY);
  });

  test("the formal case study renders and links back", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(STUDY);
    await expect(page.getByRole("heading", { level: 1, name: "Grand Theatre Emissions Dashboard" })).toBeVisible();
    // ...and a way back to the show, in the same tab
    const back = page.getByRole("link", { name: "Watch the show" });
    await expect(back).not.toHaveAttribute("target", "_blank");
    await back.click();
    await expect(page).toHaveURL(new RegExp(`${SHOW}$`));
    await page.goto(SHOW);
    // The top bar's link (the Curtain Call has the same one, further down).
    await page.locator(".gt-top").getByRole("link", { name: "Read the formal case study" }).click();
    await expect(page).toHaveURL(new RegExp(`${STUDY}$`));
    expect(errors).toEqual([]);
  });
});
