// @roski/core — one process: indexer now (M6); passport sync (M7) and API (M8) join here.
import { openDb } from "./db/index.js";
import { migrate } from "./db/migrate.js";
import { config } from "./config.js";
import { startIndexer } from "./indexer/run.js";
import { syncPassports } from "./indexer/passports.js";
import { createRpc } from "./rpc/client.js";

const db = openDb(config.dbPath);
migrate(db);
// Commits are synchronous SQLite transactions, so a signal can only land between them: exiting is safe.
let stopping = false;
for (const sig of ["SIGINT", "SIGTERM"] as const) process.on(sig, () => { stopping = true; console.log(`core: ${sig}, exiting`); db.close(); process.exit(0); });
console.log(`core: db ${config.dbPath}, rpc ${config.rpcUrl}, chain ${config.chainId}`);
if (config.passportAddress && config.passportDeployBlock !== null) {
  const rpc = createRpc(config.rpcUrl);
  const tick = () => syncPassports(db, rpc, { passport: config.passportAddress!, deployBlock: config.passportDeployBlock!,
      confirmations: config.confirmations, log: console.log })
    .then((r) => r.applied && console.log(`passports: applied ${r.applied}, cursor ${r.cursor}`))
    .catch((e) => console.error(`passports: ${(e as Error).message}`))     // next tick retries from the committed cursor
    .finally(() => { if (!stopping) setTimeout(tick, 30_000); });
  void tick();
} else console.log("core: PASSPORT_ADDRESS / PASSPORT_DEPLOY_BLOCK not set — passport sync off");
await startIndexer(db, config, { stop: () => stopping });
db.close();
