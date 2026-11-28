#!/usr/bin/env node
// Committed launcher so `npx roski` works from a fresh clone: `npm ci` runs this package's `prepare` (tsc → dist).
import("../dist/index.js").catch((e) => {
  console.error(`roski: could not load the CLI (${e.message}). Run \`npm ci\` at the repo root first.`);
  process.exit(2);
});
