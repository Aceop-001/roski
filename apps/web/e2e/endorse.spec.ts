import { test, expect } from "@playwright/test";
import { mockWallet } from "./wallet";
import { ANVIL_CHAIN_ID, ANVIL_RPC, CLAIM_URL, ENDORSE } from "./env";
import { ENDORSE_ABI } from "../lib/endorse";

const noOverflow = async (page: import("@playwright/test").Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

test("directory 'Most endorsed': ranked rows with endorsement counts, or the empty state; /leaderboard redirects there", async ({ page }) => {
  await page.goto("/leaderboard");
  await expect(page).toHaveURL(/\/directory\?filter=endorsed$/);
  await expect(page.getByRole("heading", { name: "Directory", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Most endorsed" })).toHaveAttribute("aria-current", /page|true/);
  const rows = page.getByTestId("directory-rows").locator("li[data-tier]");
  if (await rows.count()) await expect(rows.first().getByTestId("row-endorsements")).not.toHaveText(/^\D*0$/);
  else await expect(page.getByText("No endorsements yet.")).toBeVisible();
  await noOverflow(page);
});

test("endorse on /p/[address] with a mocked wallet: the count increments, then a revoke brings it back", async ({ page }, info) => {
  test.skip(!ENDORSE, "E2E_ENDORSE not set — run e2e/run-local.sh");
  const w = mockWallet(ANVIL_RPC, ANVIL_CHAIN_ID);
  await page.goto("/explore");
  // each viewport endorses a different contract, so the two runs on one local chain never see each other's state
  const target = (await page.locator('a[href^="/p/0x"]').nth(info.project.name.startsWith("mobile") ? 0 : 1).getAttribute("href"))!.slice(3) as `0x${string}`;
  const onChain = () => w.pub.readContract({ address: ENDORSE, abi: ENDORSE_ABI, functionName: "endorsementCount", args: [target] });
  const before = Number(await onChain());

  await w.install(page);
  await page.goto(`${CLAIM_URL}/p/${target}`);
  const value = page.getByTestId("endorse-count-value");
  await expect(value).toHaveText(before.toLocaleString("en-US"));
  await expect(page.getByTestId("endorse-count")).toHaveAttribute("title", /of \d+ from wallets with their own indexed activity/);
  await page.getByRole("button", { name: "Connect to endorse" }).click();
  await page.getByRole("button", { name: "Endorse", exact: true }).click();
  await expect(page.getByText("Endorsed on-chain.")).toBeVisible({ timeout: 60_000 });
  await expect(value).toHaveText((before + 1).toLocaleString("en-US"));
  await expect(page.getByText("Endorsed", { exact: true })).toBeVisible();
  expect(Number(await onChain())).toBe(before + 1);
  expect(await w.pub.readContract({ address: ENDORSE, abi: ENDORSE_ABI, functionName: "hasEndorsed", args: [target, w.account.address] })).toBe(true);
  await noOverflow(page);

  await page.getByRole("button", { name: "Revoke" }).click();
  await expect(page.getByText("Endorsement revoked.")).toBeVisible({ timeout: 60_000 });
  await expect(value).toHaveText(before.toLocaleString("en-US"));
  await expect(page.getByRole("button", { name: "Endorse", exact: true })).toBeVisible();
  expect(Number(await onChain())).toBe(before);
  expect(w.calls).toEqual(expect.arrayContaining(["eth_requestAccounts", "eth_sendTransaction"]));
});
