import { openDb } from "../db/index.js";
import { migrate } from "../db/migrate.js";
import { config } from "../config.js";
import { explorerFetcher } from "./explorer.js";
import { seedAddresses, type AddressRow } from "./addresses.js";
import { enrichVerified, type SmartContractRow } from "./contracts.js";

const db = openDb(config.dbPath);
migrate(db);
console.log(`seed: explorer ${config.explorerApi} -> ${config.dbPath}`);
const t0 = Date.now();
const done = db.prepare("SELECT value FROM sync_state WHERE key='seed_status'").pluck().get() === "complete";
if (done && !process.argv.includes("--rewalk")) {
  console.log("seed: /addresses walk already complete — skipping (pass --rewalk to walk again)");
} else {
  const r = await seedAddresses(db, explorerFetcher<AddressRow>(config.explorerApi, "/addresses"));
  console.log(`seed: ${r.status} — ${r.pages} pages this run, contracts_total=${r.contracts}, ${((Date.now() - t0) / 60000).toFixed(1)} min`);
  if (r.status !== "complete") { db.close(); process.exit(1); }
}
const e = await enrichVerified(db, explorerFetcher<SmartContractRow>(config.explorerApi, "/smart-contracts"));
console.log(`enrich: ${e.pages} pages, ${e.rows} verified rows, ${e.updated} updated, ${e.inserted} inserted (not on /addresses), contracts_total=${db.prepare("SELECT count(*) FROM contracts").pluck().get()}`);
db.close();
