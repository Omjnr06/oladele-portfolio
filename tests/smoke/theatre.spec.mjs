import { test, expect } from "@playwright/test";
import { watchErrors } from "../routes.mjs";
import { show, acts, cues, scenes, ROOMS } from "../../src/content/grandTheatre/index.js";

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
    await expect(page.locator('[id^="cue-"]')).toHaveCount(cues.length);
    if (!show.published) await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    expect(supabase, "no Supabase media on load").toEqual([]);
    expect(errors).toEqual([]);
  });

  test("the room nav jumps to a room and marks it current", async ({ page }) => {
    await page.goto(SHOW);
    await page.locator("#gt-nav-prompt-book").click();
    await expect(page.locator("#prompt-book")).toBeInViewport();
    await expect(page.locator("#gt-nav-prompt-book")).toHaveAttribute("aria-current", "true");
  });

  test("reduced motion shows the lobby and stage without the scroll sequence", async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce" });
    const page = await ctx.newPage();
    await page.goto(SHOW);
    await expect(page.locator(".gt-marquee")).toBeInViewport();
    await expect(page.locator(".gt-curtain")).toHaveCount(0);
    await ctx.close();
  });

  test("intermissions count the Prompt Book, and no clip loads until its scene is on stage", async ({ page }) => {
    const mp4 = [];
    page.on("request", (r) => /\.mp4/.test(r.url()) && mp4.push(r.url()));
    await page.goto(SHOW);
    for (const a of acts.filter((x) => x.status === "done" && x.intermission)) await expect(page.locator(`#intermission-${a.id}`)).toBeAttached();
    const last = acts.filter((x) => x.status === "done" && x.intermission?.some((s) => s.value === "decisions")).at(-1);
    if (last) await expect(page.locator(`#intermission-${last.id} [aria-label="${cues.length}"]`)).toBeAttached();
    expect(mp4, "no video on load").toEqual([]);
  });

  test("a scene opens how it really went, and Escape closes it", async ({ page }) => {
    const scene = scenes.find((s) => s.more);
    await page.goto(`${SHOW}#scene-${scene.id}`);
    await page.waitForTimeout(1500);
    await page.locator(".gt-flown:not([inert]) .gt-more").first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("a hash deep link lands on that cue", async ({ page }) => {
    await page.goto(`${SHOW}#cue-apis-for-facts`);
    await expect(page.locator("#cue-apis-for-facts")).toBeInViewport();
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
