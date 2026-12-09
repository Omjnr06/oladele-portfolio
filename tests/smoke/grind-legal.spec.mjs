// The privacy policy and terms: public (no account needed, even with accounts off), linked from
// each other and from the sign-in page, with a working contact address. Google's consent screen links here.
import { test, expect } from "@playwright/test";
import { ruleMisses } from "./rules.mjs";

for (const [path, title, other] of [["/grind/privacy", "Privacy", "Terms"], ["/grind/terms", "Terms", "Privacy policy"]]) {
  test(`${path} reads on its own and links to the ${other.toLowerCase()}`, async ({ page }) => {
    // /grind pages get a per-request script nonce (src/proxy.js): a page built statically would have
    // every script blocked. Catch that here, for this page and the sign-in page below.
    const blocked = [];
    page.on("console", (m) => /Content Security Policy/.test(m.text()) && blocked.push(m.text().slice(0, 120)));
    const res = await page.goto(`${path}?theme=modern-cyan`);
    expect(res.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect(page.getByText(/^Last updated /)).toBeVisible();
    await expect(page.getByRole("link", { name: "grind@magbadelojr.com" }).first()).toHaveAttribute("href", "mailto:grind@magbadelojr.com");
    await page.waitForLoadState("networkidle");
    expect(blocked).toEqual([]);
    await page.getByRole("link", { name: other, exact: true }).last().click();
    await expect(page).toHaveURL(new RegExp(other === "Terms" ? "/grind/terms$" : "/grind/privacy$"));
  });
}

test("the sign-in page links to both", async ({ page }) => {
  await page.goto("/grind/login?theme=modern-cyan");
  await expect(page.getByRole("link", { name: "Terms" })).toHaveAttribute("href", "/grind/terms");
  await expect(page.getByRole("link", { name: "Privacy policy" })).toHaveAttribute("href", "/grind/privacy");
});

test("paper: every line of the privacy policy and terms sits on the ruled lines", async ({ page }) => {
  for (const path of ["/grind/privacy", "/grind/terms"]) {
    await page.goto(`${path}?theme=paper-cream`);
    await page.evaluate(() => document.fonts.ready);
    await expect.poll(async () => (await ruleMisses(page, ".paper-page")).filter((r) => r.off > 1.5), { timeout: 8000 }).toEqual([]);
  }
});

// Google checks the app's home page for a privacy policy link before it publishes the sign-in screen.
test("the board links to the privacy policy, terms and contact address", async ({ page }) => {
  await page.goto("/grind/board?theme=modern-cyan");
  const footer = page.locator("footer").last();
  await expect(footer.getByRole("link", { name: "Privacy" })).toHaveAttribute("href", "/grind/privacy");
  await expect(footer.getByRole("link", { name: "Terms" })).toHaveAttribute("href", "/grind/terms");
  await expect(footer.getByRole("link", { name: "grind@magbadelojr.com" })).toHaveAttribute("href", "mailto:grind@magbadelojr.com");
});
