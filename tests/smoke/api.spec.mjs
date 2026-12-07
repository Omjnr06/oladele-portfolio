import { test, expect } from "@playwright/test";

test.describe.configure({ mode: "serial" });

test("track rejects a wrong secret and GET", async ({ request }, info) => {
  test.skip(info.project.name !== "smoke-desktop", "run once");
  expect((await request.post("/api/track?c=smoke-test&k=wrong")).status()).toBe(401);
  expect((await request.get("/api/track?c=smoke-test&k=wrong")).status()).toBe(405);
});

test("applications are signed-in only and the Notion and key routes are gone", async ({ request }, info) => {
  test.skip(info.project.name !== "smoke-desktop", "run once");
  expect((await request.get("/api/grind/applications")).status()).toBe(401);
  expect((await request.get("/api/applied")).status()).toBe(404);
  expect((await request.post("/api/grind/unlock", { data: { key: "x" } })).status()).toBe(404);
});
