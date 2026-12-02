// @roski/core — one process, one SQLite handle: API (M8) + indexer (M6) + passport sync (M7).
import { openDb } from "./db/index.js";
import { migrate } from "./db/migrate.js";
import { config } from "./config.js";
import { startIndexer } from "./indexer/run.js";
import { syncPassports } from "./indexer/passports.js";
import { syncDirectory } from "./indexer/directory.js";
import { syncEndorse } from "./indexer/endorse.js";
import { createRpc } from "./rpc/client.js";
import { createMultiRpc } from "./rpc/multi.js";
import { buildServer } from "./api/server.js";

/** Chain reads for the indexer and syncs: the configured endpoint first, then the others in QIE_RPC_URLS only when it fails. */
const chainRpc = () => config.readRpcUrls.length
  ? createMultiRpc([config.rpcUrl, ...config.readRpcUrls.filter((u) => u !== config.rpcUrl)], { sticky: true })
  : createRpc(config.rpcUrl);

const db = openDb(config.dbPath);
migrate(db);
// Commits are synchronous SQLite transactions, so a signal can only land between them: exiting is safe.
let stopping = false;
for (const sig of ["SIGINT", "SIGTERM"] as const) process.on(sig, () => { stopping = true; console.log(`core: ${sig}, exiting`); db.close(); process.exit(0); });
console.log(`core: db ${config.dbPath}, rpc ${config.rpcUrl}, chain ${config.chainId}`);
if (config.passportAddress && config.passportDeployBlock !== null) {
  const rpc = chainRpc();
  const tick = () => syncPassports(db, rpc, { passport: config.passportAddress!, deployBlock: config.passportDeployBlock!,
      confirmations: config.confirmations, log: console.log })
    .then((r) => r.applied && console.log(`passports: applied ${r.applied}, cursor ${r.cursor}`))
    .catch((e) => console.error(`passports: ${(e as Error).message}`))     // next tick retries from the committed cursor
    .finally(() => { if (!stopping) setTimeout(tick, 30_000); });
  void tick();
} else console.log("core: PASSPORT_ADDRESS / PASSPORT_DEPLOY_BLOCK not set — passport sync off");
if (config.directoryAddress && config.directoryDeployBlock !== null) {
  const rpc = chainRpc();
  const tick = () => syncDirectory(db, rpc, { directory: config.directoryAddress!, deployBlock: config.directoryDeployBlock!,
      confirmations: config.confirmations })
    .then((r) => r.applied && console.log(`directory: applied ${r.applied}, cursor ${r.cursor}`))
    .catch((e) => console.error(`directory: ${(e as Error).message}`))     // next tick retries from the committed cursor
    .finally(() => { if (!stopping) setTimeout(tick, 30_000); });
  void tick();
} else console.log("core: DIRECTORY_ADDRESS / DIRECTORY_DEPLOY_BLOCK not set — directory sync off");
if (config.endorseAddress && config.endorseDeployBlock !== null) {
  const rpc = chainRpc();
  const tick = () => syncEndorse(db, rpc, { endorse: config.endorseAddress!, deployBlock: config.endorseDeployBlock!,
      confirmations: config.confirmations })
    .then((r) => r.applied && console.log(`endorse: applied ${r.applied}, cursor ${r.cursor}`))
    .catch((e) => console.error(`endorse: ${(e as Error).message}`))     // next tick retries from the committed cursor
    .finally(() => { if (!stopping) setTimeout(tick, 30_000); });
  void tick();
} else console.log("core: ENDORSE_ADDRESS / ENDORSE_DEPLOY_BLOCK not set — endorse sync off");
const app = await buildServer({ db, windowHours: config.windowHours, logger: true, internalToken: config.internalToken,
  passport: config.passportAddress, rpc: config.passportAddress ? createMultiRpc(config.readRpcUrls.length ? config.readRpcUrls : [config.rpcUrl], { timeoutMs: 5000 }) : null });
if (config.readRpcUrls.length) console.log(`core: live reads over ${config.readRpcUrls.length} RPC endpoints, fastest first`);
await app.listen({ port: config.port, host: "0.0.0.0" });
// The indexer must never take the API down: if it ever stops with an error, log it and start it again a minute later.
while (!stopping) {
  try {
    await startIndexer(db, config, { stop: () => stopping, rpc: chainRpc() });
  } catch (e) {
    console.error(`indexer: stopped with ${(e as Error).message} — the API stays up; restarting the indexer in 60 s`);
    await new Promise((r) => setTimeout(r, 60_000));
  }
}
db.close();
