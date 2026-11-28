import type Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { openDb } from "./index.js";
import { config } from "../config.js";

/** Online backup through better-sqlite3 (§7). The sqlite3 CLI is not available here. */
export async function backup(db: Database.Database, dir: string, now = new Date()): Promise<string> {
  mkdirSync(dir, { recursive: true });
  const out = join(dir, `roski-${now.toISOString().slice(0, 10)}.db`);
  await db.backup(out);
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const db = openDb(config.dbPath);
  const out = await backup(db, resolve("backups"));
  console.log(`backup written: ${out}`);
  db.close();
}
