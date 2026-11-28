import { defineConfig } from "@playwright/test";

/**
 * §15 E2E: explore → profile → check → claim (mocked wallet) → docs, at 390 px and 1440 px; axe on all 7 pages.
 * Needs running services — see e2e/run-local.sh, which starts the local claim chain and sets the E2E_* variables.
 */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120_000,
  reporter: [["list"]],
  use: { baseURL: process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000", trace: "off" },
  projects: [
    { name: "mobile-390", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
    { name: "desktop-1440", use: { viewport: { width: 1440, height: 900 } } },
  ],
});
