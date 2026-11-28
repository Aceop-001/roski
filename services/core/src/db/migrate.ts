import type Database from "better-sqlite3";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join } from "node:path";
import { openDb } from "./index.js";
import { config } from "../config.js";

const MIGRATIONS_DIR = fileURLToPath(new URL("../../migrations/", import.meta.url));

/** sync_state keys whose initial value is true before anything has run. Runtime keys are written by their owners. */
const INITIAL_STATE: Record<string, string> = { seed_status: "pending", gaps: "0", reorgs_24h: "0" };

/** Apply every pending migrations/*.sql in name order, each in its own transaction. Idempotent. */
export function migrate(db: Database.Database, dir = MIGRATIONS_DIR): { applied: string[] } {
  db.exec("CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY, applied_at INTEGER NOT NULL)");
  const done = new Set(db.prepare("SELECT version FROM schema_migrations").pluck().all() as string[]);
  const files = readdirSync(dir).filter((f) => /^\d{3}_.+\.sql$/.test(f)).sort();
  const applied: string[] = [];

  for (const file of files) {
    const version = file.replace(/\.sql$/, "");
    if (done.has(version)) continue;
    let sql = readFileSync(join(dir, file), "utf8");
    // 001 declares schema_migrations itself; it already exists (created above), so skip that one statement.
    sql = sql.replace(/CREATE TABLE schema_migrations \([^;]*\);/, "");
    db.transaction(() => {
      db.exec(sql);
      db.prepare("INSERT INTO schema_migrations(version, applied_at) VALUES (?, ?)").run(version, Math.floor(Date.now() / 1000));
    })();
    applied.push(version);
  }

  const latest = files.at(-1)?.replace(/\.sql$/, "");
  db.transaction(() => {
    const ins = db.prepare("INSERT INTO sync_state(key, value) VALUES (?, ?) ON CONFLICT(key) DO NOTHING");
    for (const [k, v] of Object.entries(INITIAL_STATE)) ins.run(k, v);
    if (latest) {
      db.prepare("INSERT INTO sync_state(key, value) VALUES ('schema_version', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
        .run(latest);
    }
  })();
  return { applied };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const db = openDb(config.dbPath);
  const { applied } = migrate(db);
  console.log(applied.length ? `applied: ${applied.join(", ")}` : "up to date", `(${config.dbPath})`);
  db.close();
}
