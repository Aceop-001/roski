import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Hex } from "viem";

export const CLAIM_URL = process.env.E2E_CLAIM_URL ?? "http://127.0.0.1:3002";
export const ANVIL_RPC = process.env.E2E_ANVIL_RPC ?? "http://127.0.0.1:8545";
export const ANVIL_CHAIN_ID = Number(process.env.E2E_ANVIL_CHAIN_ID ?? 31337);
export const PASSPORT = (process.env.E2E_PASSPORT ?? "") as Hex;
export const ENDORSE = (process.env.E2E_ENDORSE ?? "") as Hex;

/** DemoTarget bytecode from `forge build` (packages/contracts/script/ClaimDemo.s.sol): owner() returns the constructor arg. */
export function demoTargetArtifact(): { abi: readonly unknown[]; bytecode: Hex } {
  const p = resolve(__dirname, "../../../packages/contracts/out/ClaimDemo.s.sol/DemoTarget.json");   // specs compile to CJS
  const j = JSON.parse(readFileSync(p, "utf8"));
  return { abi: j.abi, bytecode: j.bytecode.object };
}
