// @roski/core — one process: indexer now (M6); passport sync (M7) and API (M8) join here.
import { openDb } from "./db/index.js";
import { migrate } from "./db/migrate.js";
import { config } from "./config.js";
import { startIndexer } from "./indexer/run.js";

const db = openDb(config.dbPath);
migrate(db);
// Commits are synchronous SQLite transactions, so a signal can only land between them: exiting is safe.
let stopping = false;
for (const sig of ["SIGINT", "SIGTERM"] as const) process.on(sig, () => { stopping = true; console.log(`core: ${sig}, exiting`); db.close(); process.exit(0); });
console.log(`core: db ${config.dbPath}, rpc ${config.rpcUrl}, chain ${config.chainId}`);
await startIndexer(db, config, { stop: () => stopping });
db.close();
