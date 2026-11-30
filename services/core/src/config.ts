import { config as loadEnv } from "dotenv";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

// Root .env (git-ignored). Missing file is fine: defaults below apply.
loadEnv({ path: fileURLToPath(new URL("../../../.env", import.meta.url)), quiet: true });

export const config = {
  dbPath: resolve(process.env.DB_PATH ?? "./data/roski.db"),
  explorerApi: process.env.EXPLORER_API ?? "https://mainnet.qie.digital/api/v2",
  rpcUrl: process.env.QIE_RPC_URL ?? "https://mainnet.qie.digital/api/eth-rpc",
  // live reads a page waits on (resolve, check, builder) go to the fastest of these; the indexer keeps rpcUrl
  readRpcUrls: (process.env.QIE_RPC_URLS ?? "").split(",").map((u) => u.trim()).filter(Boolean),
  chainId: Number(process.env.QIE_CHAIN_ID ?? 1990),
  windowHours: Number(process.env.INDEX_WINDOW_HOURS ?? 72),
  concurrency: Number(process.env.INDEX_CONCURRENCY ?? 16),
  maxConcurrency: Number(process.env.INDEX_MAX_CONCURRENCY ?? 32),
  confirmations: Number(process.env.INDEX_CONFIRMATIONS ?? 12),   // applied to passport sync (§9.5), see D-012
  port: Number(process.env.PORT ?? 4000),
  internalToken: process.env.ROSKI_INTERNAL_TOKEN || null,   // D-020; must be ≥ 32 random chars in production
  passportAddress: process.env.PASSPORT_ADDRESS || null,
  passportDeployBlock: process.env.PASSPORT_DEPLOY_BLOCK ? Number(process.env.PASSPORT_DEPLOY_BLOCK) : null,
  directoryAddress: process.env.DIRECTORY_ADDRESS || null,
  directoryDeployBlock: process.env.DIRECTORY_DEPLOY_BLOCK ? Number(process.env.DIRECTORY_DEPLOY_BLOCK) : null,
  endorseAddress: process.env.ENDORSE_ADDRESS || null,
  endorseDeployBlock: process.env.ENDORSE_DEPLOY_BLOCK ? Number(process.env.ENDORSE_DEPLOY_BLOCK) : null,
};
