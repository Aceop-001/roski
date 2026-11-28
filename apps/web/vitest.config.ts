import { defineConfig } from "vitest/config";

// Unit tests only; Playwright specs in e2e/ run with `npm run e2e` (or e2e/run-local.sh).
export default defineConfig({ test: { include: ["test/**/*.test.ts"] } });
