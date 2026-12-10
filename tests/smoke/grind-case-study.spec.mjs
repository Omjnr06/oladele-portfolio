// /projects/grind: the case study, its live strip (board reel + public totals) and the git-log version
// history; and the Grind project card that leads to it. The public API is mocked here so the numbers are known.
import { test, expect } from "@playwright/test";

const REEL = Array.from({ length: 8 }, (_, i) => ({ id: `r${i}`, company: `Company ${i}`, title: "Software Engineer Intern", where: "Toronto", age: "1h" }));
const DATA = { total: 3150, reel: REEL, numbers: [{ id: "applications", label: "Internships logged", value: 240, note: "by everyone using it" }] };
const mock = (page, data = DATA) => page.route("**/api/grind/public", (r) => r.fulfill({ json: data }));

for (const theme of ["modern-cyan", "paper-cream"]) {
  test(`the case study shows the live board and the totals (${theme})`, async ({ page }) => {
    const blocked = [];
    page.on("console", (m) => /Content Security Policy/.test(m.text()) && blocked.push(m.text().slice(0, 120)));
    page.on("pageerror", (e) => blocked.push(e.message));
    await mock(page);
    await page.goto(`/projects/grind?theme=${theme}`);
    await expect(page.getByRole("heading", { level: 1, name: "Grind" })).toBeVisible();
    await expect(page.locator('[data-number="open"]')).toContainText("3,150");
    await expect(page.locator('[data-number="applications"]')).toContainText("240");
    await expect(page.locator(".board-reel-track li").first()).toContainText("Company 0");
    await expect(page.getByRole("link", { name: /open grind/i })).toHaveAttribute("href", "/grind");
    expect(blocked).toEqual([]);
  });
}

test("with no totals yet, only the open-roles count shows (nothing under 10 is ever sent)", async ({ page }) => {
  await mock(page, { ...DATA, numbers: [] });
  await page.goto("/projects/grind?theme=modern-cyan");
  await expect(page.locator('[data-number="open"]')).toBeVisible();
  await expect(page.locator("[data-number]")).toHaveCount(1);
});

test("the version history is a git log of real commits, played in once", async ({ page }) => {
  await mock(page);
  await page.goto("/projects/grind?theme=modern-cyan");
  await page.getByRole("tab", { name: "Version history" }).click();
  const log = page.locator(".git-log");
  await log.scrollIntoViewIfNeeded();
  await expect(log).toHaveAttribute("data-state", "on");
  const entries = log.locator(".git-log-entry");
  expect(await entries.count()).toBeGreaterThanOrEqual(8);
  await expect(entries.first()).toContainText("commit 4f6b5a4");
  await expect(entries.last()).toBeVisible();
  await expect(entries.last()).toHaveCSS("opacity", "1");
});

test("under reduced motion the git log is simply there", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await mock(page);
  await page.goto("/projects/grind?theme=paper-cream");
  await page.getByRole("tab", { name: "Version history" }).click();
  const last = page.locator(".git-log-entry").last();
  await expect(last).toHaveCSS("opacity", "1");
  await expect(page.locator(".git-log-msg").first()).toHaveCSS("animation-name", "none");
});

test("the Grind project card shows the live reel and leads to the case study", async ({ page }, info) => {
  test.skip(info.project.name !== "smoke-desktop", "the card's reel needs a wide media box");
  await mock(page);
  await page.goto("/projects?theme=modern-cyan");
  await page.locator('[data-leaf="grind"]').first().click();
  await expect(page.locator(".board-reel-flat:visible").first()).toBeVisible();
  const read = page.getByRole("link", { name: "Read case study" });
  await expect(read).toHaveAttribute("href", "/projects/grind");
});

test("on a laptop the live board sits beside the title, not under it", async ({ page }, info) => {
  test.skip(info.project.name !== "smoke-desktop", "phones stack it under the buttons");
  await mock(page);
  await page.goto("/projects/grind?theme=modern-cyan");
  const title = await page.getByRole("heading", { level: 1, name: "Grind" }).boundingBox();
  const reel = page.locator(".board-reel").first();
  await expect(reel).toBeVisible();
  const box = await reel.boundingBox();
  expect(box.x).toBeGreaterThan(title.x + title.width);
  expect(box.y).toBeLessThan(title.y + 200);
});
