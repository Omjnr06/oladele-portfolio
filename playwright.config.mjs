import { defineConfig, devices } from "@playwright/test";
import { TEST_AUTH_SECRET } from "./tests/auth-secret.mjs";

const PORT = 3100;

export default defineConfig({
  testDir: "./tests",
  outputDir: "./tests/.results",
  snapshotPathTemplate: "{testDir}/.baseline/{arg}{ext}",
  timeout: process.env.CI ? 90_000 : 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: 4,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    launchOptions: { args: ["--host-resolver-rules=MAP *.supabase.co ~NOTFOUND"] },
  },
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
    timeout: 60_000,
    env: {
      ...process.env,
      GRIND_ACCOUNTS: "beta",
      BETTER_AUTH_SECRET: TEST_AUTH_SECRET,
      BETTER_AUTH_URL: `http://localhost:${PORT}`,
    },
  },
  projects: [
    {
      name: "smoke-desktop",
      testDir: "./tests/smoke",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 600 } },
    },
    {
      name: "smoke-phone",
      testDir: "./tests/smoke",
      use: { ...devices["Pixel 7"], viewport: { width: 390, height: 700 } },
    },
    {
      // Needs the test database (the CI data job): TEST_ADMIN_URL plus GRIND_DATABASE_URL for the server.
      name: "signed-in",
      testDir: "./tests/signed-in",
      fullyParallel: false,
      use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 800 } },
    },
    {
      name: "visual",
      testDir: "./tests/visual",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
