import { test, expect } from "@playwright/test";
import { watchErrors } from "../routes.mjs";
import { show, acts, cues, scenes, booth, ROOMS } from "../../src/content/grandTheatre/index.js";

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
    if (last) await expect(page.locator(`#intermission-${last.id} [aria-label="${cues.length}"]`)).toBeAttached();
    expect(mp4, "no video on load").toEqual([]);
  });

  test("a scene opens its Notes with the decision behind it, and Escape closes it", async ({ page }) => {
    const scene = scenes.find((s) => s.more);
    await page.goto(`${SHOW}#scene-${scene.id}`);
    await page.waitForTimeout(1500);
    await page.locator(".gt-flown:not([inert]) .gt-more").first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    if (scene.cue) await expect(page.getByRole("dialog")).toContainText(cues.find((c) => c.id === scene.cue).call);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("a hash deep link lands on that decision", async ({ page }) => {
    await page.goto(`${SHOW}#decision-apis-for-facts`);
    await expect(page.locator("#decision-apis-for-facts")).toBeInViewport();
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
    await page.locator("#decision-confidence-tags a[href='#booth-confidence-tags']").click();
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

  test("the formal case study renders and links back", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(STUDY);
    await expect(page.getByRole("heading", { level: 1, name: "Grand Theatre Emissions Dashboard" })).toBeVisible();
    await page.goto(SHOW);
    await page.getByRole("link", { name: "Read the formal case study" }).click();
    await expect(page).toHaveURL(new RegExp(`${STUDY}$`));
    expect(errors).toEqual([]);
  });
});
