import { config as loadEnv } from "dotenv";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

// Root .env (git-ignored). Missing file is fine: defaults below apply.
loadEnv({ path: fileURLToPath(new URL("../../../.env", import.meta.url)), quiet: true });

export const config = {
  dbPath: resolve(process.env.DB_PATH ?? "./data/roski.db"),
  explorerApi: process.env.EXPLORER_API ?? "https://mainnet.qie.digital/api/v2",
};
