import { test, expect } from "@playwright/test";
import { parseAbi } from "viem";
import { mockWallet } from "./wallet";
import { ANVIL_CHAIN_ID, ANVIL_RPC, CLAIM_URL, PASSPORT, demoTargetArtifact } from "./env";

const SAFETY = "Verified source code means the source was published. It does not mean the owner controls this contract or that it is safe.";
const noOverflow = async (page: import("@playwright/test").Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

test("explore → profile → check → claim (mocked wallet) → docs", async ({ page }, info) => {
  // 1. Explore: real mainnet rows, freshness line, search narrows the list
  await page.goto("/explore");
  await expect(page.getByRole("heading", { name: "Explore" })).toBeVisible();
  await expect(page.getByText(/indexed through block [\d,]+/)).toBeVisible();
  const rows = page.locator('a[href^="/p/0x"]');
  await expect(rows.first()).toBeVisible();
  expect(await rows.count()).toBe(25);
  await page.locator("#q").fill("oracle");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page).toHaveURL(/q=oracle/);
  await expect(rows.first()).toBeVisible();
  await noOverflow(page);

  // 2. Profile of the first result
  const href = (await rows.first().getAttribute("href"))!;
  await rows.first().click();
  await expect(page).toHaveURL(href);
  await expect(page.getByRole("heading", { name: "Activity" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Passport" })).toBeVisible();
  await expect(page.getByText(/indexed through block [\d,]+/)).toBeVisible();
  await noOverflow(page);

  // 3. Checker: exactly one verdict + the safety note, never "unverified"
  await page.getByRole("link", { name: /Open the checker/ }).click();
  await expect(page).toHaveURL(/\/check\/0x[0-9a-f]{40}$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^(Passport found|Passport revoked|No passport)$/);
  await expect(page.getByText(SAFETY)).toBeVisible();
  expect((await page.locator("main").innerText()).toLowerCase()).not.toContain("unverified");
  await noOverflow(page);

  // 4. Claim with a mocked wallet on the LOCAL claim chain: fresh target whose owner() is the wallet → owner-verified
  test.skip(!PASSPORT, "E2E_PASSPORT not set — run e2e/run-local.sh");
  const w = mockWallet(ANVIL_RPC, ANVIL_CHAIN_ID);
  const art = demoTargetArtifact();
  const deployHash = await w.wallet.deployContract({ abi: art.abi as never, bytecode: art.bytecode, args: [w.account.address] as never,
    gas: BigInt(300_000) });
  const target = (await w.pub.waitForTransactionReceipt({ hash: deployHash })).contractAddress!;
  const name = `e2e-${info.project.name}-${Date.now().toString(36)}`;
  await w.install(page);
  await page.goto(`${CLAIM_URL}/claim/${target}`);
  await page.getByRole("button", { name: /^Connect/ }).click();
  await page.locator("#name").fill(name);
  await expect(page.getByText(/Ready\./)).toBeVisible();
  await expect(page.getByText("owner-verified", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Sign and claim" }).click();
  await expect(page.getByText("Passport claimed.")).toBeVisible({ timeout: 60_000 });
  await noOverflow(page);
  const abi = parseAbi(["function resolve(address) view returns (bool,address,bytes32,bool,bool,uint64,bool)", "function nameOf(address) view returns (string)"]);
  const [r, nm] = await Promise.all([
    w.pub.readContract({ address: PASSPORT, abi, functionName: "resolve", args: [target] }),
    w.pub.readContract({ address: PASSPORT, abi, functionName: "nameOf", args: [target] }),
  ]);
  expect({ claimed: r[0], owner: r[1], ownerVerified: r[4], name: nm }).toEqual({ claimed: true, owner: w.account.address, ownerVerified: true, name });
  expect(w.calls).toEqual(expect.arrayContaining(["eth_requestAccounts", "eth_signTypedData_v4", "eth_sendTransaction"]));

  // 5. Docs: every API route listed from the live OpenAPI document
  await page.goto("/docs");
  await expect(page.getByRole("heading", { name: "Build on Roski." })).toBeVisible();
  await expect(page.locator("main").getByText(/^GET$/)).toHaveCount(15);   // 15 routes incl. /check (v3 P7), /summary + /directory (D-030), /builder (D-031), /atlas (D-032), /endorsements + /leaderboard
  await noOverflow(page);
});

test("home and status: live figures, freshness, no overflow", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("deserves a name");
  await expect(page.getByText("Contracts in the registry")).toBeVisible();
  await expect(page.getByText(/indexed through block [\d,]+/)).toBeVisible();
  await noOverflow(page);
  await page.goto("/status");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^(All systems normal\.|Running, with warnings\.|Degraded\.)$/);
  await expect(page.locator("main li")).toHaveCount(8);   // + Network row (mainnet push P3)
  await noOverflow(page);
});
