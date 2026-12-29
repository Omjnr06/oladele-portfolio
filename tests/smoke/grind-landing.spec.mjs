// /grind for someone who isn't signed in: the pitch, the live board reel, and two ways in.
// (Signed-in people skip it: tests/signed-in/applications.spec.mjs.)
import { test, expect } from "@playwright/test";
import { lineMisses, ruleMisses } from "./rules.mjs";

test("the home page explains Grind and leads to the board", async ({ page }) => {
  const blocked = [];
  page.on("console", (m) => /Content Security Policy/.test(m.text()) && blocked.push(m.text().slice(0, 120)));
  await page.goto("/grind?theme=modern-cyan");
  await expect(page.getByRole("heading", { level: 1, name: "Your whole internship search, in one place." })).toBeVisible();
  await expect(page.getByText("Built by a student, for students.")).toBeVisible();
  // the test server runs accounts in beta: sign-up is the beta, and says it's invite-only
  await expect(page.getByRole("link", { name: "Join the beta" })).toHaveAttribute("href", "/grind/login?next=%2Fgrind%2Fboard");
  await expect(page.getByRole("heading", { name: "How it works" })).toBeVisible();
  const footer = page.locator("footer").last();
  await expect(footer.getByRole("link", { name: "Privacy" })).toHaveAttribute("href", "/grind/privacy");
  await expect(footer.getByRole("link", { name: "Terms" })).toHaveAttribute("href", "/grind/terms");
  await page.waitForLoadState("networkidle");
  expect(blocked).toEqual([]);

  const browse = page.getByRole("link", { name: /^Browse [\d,]* ?open roles$/ });
  await expect(browse).toHaveAttribute("href", "/grind/board");
  await browse.click();
  await expect(page).toHaveURL(/\/grind\/board(\?|$)/);
  await expect(page.getByRole("heading", { name: "Open roles" })).toBeVisible();
});

test("the board reel moves, and stays still under reduced motion", async ({ page }) => {
  await page.goto("/grind?theme=modern-cyan");
  const track = page.locator(".board-reel-track");
  test.skip((await track.count()) === 0, "no feed in this environment, so no reel");
  await expect(track).toHaveCSS("animation-name", "board-reel");
  // decorative: hidden from screen readers, and the real roles are one click away
  await expect(page.locator(".board-reel")).toHaveAttribute("aria-hidden", "true");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(track).toHaveCSS("animation-name", "none");
});

test("paper: the home page's text sits on the ruled lines", async ({ page }) => {
  await page.goto("/grind?theme=paper-cream");
  await page.evaluate(() => document.fonts.ready);
  await expect.poll(async () => (await ruleMisses(page, ".paper-page")).filter((r) => r.off > 1.5), { timeout: 8000 }).toEqual([]);
});

test("paper: every line of the headline and the line above it sits on a rule", async ({ page }) => {
  await page.goto("/grind?theme=paper-cream");
  await page.evaluate(() => document.fonts.ready);
  const hero = ".paper-page section:first-of-type :is(h1, h1 ~ p, p:has(+ h1))";
  await expect.poll(async () => (await lineMisses(page, hero)).filter((r) => r.off > 1.5), { timeout: 8000 }).toEqual([]);
  expect((await lineMisses(page, hero)).length).toBeGreaterThanOrEqual(4); // the student line + every headline line
});

test("paper: text snapped while the entrance is still sliding in still lands on the rules", async ({ page }) => {
  // A fast browser (fonts cached) snaps during the 0.5s slide-in; the snap must use where the text will
  // settle, not where it is mid-slide, or every line ends up ~10px under its rule.
  await page.goto("/grind?theme=paper-cream");
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => new Promise((done) => {
    for (const e of document.querySelectorAll(".paper-page section:first-of-type .rise-in")) {
      e.style.animation = "none";
      void e.offsetWidth;
      e.style.animation = "";
    }
    setTimeout(() => {
      window.dispatchEvent(new Event("omj:page"));
      done();
    }, 120);
  }));
  await page.waitForTimeout(1200);
  const hero = ".paper-page section:first-of-type :is(h1, h1 ~ p, p:has(+ h1))";
  expect((await lineMisses(page, hero)).filter((r) => r.off > 1.5)).toEqual([]);
});

test("paper: coming back with Back (the page zooms in as it enters) still lands on the rules", async ({ page }) => {
  await page.goto("/grind?theme=paper-cream");
  await page.evaluate(() => document.fonts.ready);
  await page.locator('a[href="/projects"]').first().click();
  await page.waitForURL(/\/projects/);
  await page.goBack();
  await page.waitForURL(/\/grind(\?|$)/);
  const hero = ".paper-page section:first-of-type :is(h1, h1 ~ p, p:has(+ h1))";
  await page.waitForTimeout(1500);
  expect((await lineMisses(page, hero)).filter((r) => r.off > 1.5)).toEqual([]);
});

test("a deleted account's goodbye shows on the home page", async ({ page }) => {
  await page.goto("/grind?deleted=1&theme=modern-cyan");
  await expect(page).toHaveURL(/\/grind\?deleted=1/);
  await expect(page.getByRole("status")).toHaveText("Your Grind account and everything in it has been deleted.");
});

test("hovering 'one place' files the papers into the folder without moving the headline", async ({ page }, info) => {
  test.skip(info.project.name !== "smoke-desktop", "hover is a desktop gesture (phones get it on tap)");
  await page.goto("/grind?theme=modern-cyan");
  const h1 = page.getByRole("heading", { level: 1 });
  await expect(h1).toHaveAccessibleName("Your whole internship search, in one place.");
  await page.waitForTimeout(1500);
  const before = await h1.boundingBox();
  await page.locator(".inbox-word").hover();
  await expect(page.locator(".inbox-word")).toHaveAttribute("data-run", "true");
  await expect(page.locator(".inbox-slot")).toBeVisible();
  await expect(page.locator(".inbox-slot")).toHaveAttribute("aria-hidden", "true");
  expect(await h1.boundingBox()).toEqual(before);
  // it sits beside the words, never over the line above (measured once it has opened)
  await page.waitForTimeout(500);
  const slot = await page.locator(".inbox-slot").boundingBox();
  const words = await page.locator(".inbox-word").boundingBox();
  expect(slot.x).toBeGreaterThan(words.x + words.width);
  expect(slot.y).toBeGreaterThanOrEqual(words.y - 1);
  await expect(h1).toHaveAccessibleName("Your whole internship search, in one place.");
});

test("under reduced motion the folder never appears", async ({ page }, info) => {
  test.skip(info.project.name !== "smoke-desktop", "hover is a desktop gesture");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/grind?theme=paper-cream");
  await page.locator(".inbox-word").hover();
  await page.waitForTimeout(500);
  await expect(page.locator(".inbox-slot")).toHaveCount(0);
});

test("the How it works cards lift on hover", async ({ page }, info) => {
  test.skip(info.project.name !== "smoke-desktop", "hover is a desktop gesture");
  await page.goto("/grind?theme=modern-cyan");
  const card = page.locator(".step-card").first();
  await card.scrollIntoViewIfNeeded();
  await expect(card).toHaveCSS("transform", "none");
  await card.hover();
  await expect(card).not.toHaveCSS("transform", "none");
});
