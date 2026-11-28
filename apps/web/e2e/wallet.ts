import type { Page } from "@playwright/test";
import { createPublicClient, createWalletClient, defineChain, http, type Hex } from "viem";
import { mnemonicToAccount } from "viem/accounts";

/**
 * Mocked wallet for E2E (§15): a standard EIP-1193 `window.ethereum` in the page; signing and sending happen in the
 * test process with anvil's PUBLIC dev mnemonic against the LOCAL claim chain. No real network, no real funds.
 * Gas comes from eth_estimateGas (+20 %), never viem's auto-fill (D-017).
 */
export function mockWallet(rpcUrl: string, chainId: number, addressIndex = 1) {
  const chain = defineChain({ id: chainId, name: "local", nativeCurrency: { name: "QIE", symbol: "QIE", decimals: 18 }, rpcUrls: { default: { http: [rpcUrl] } } });
  const account = mnemonicToAccount("test test test test test test test test test test test junk", { addressIndex });
  const pub = createPublicClient({ chain, transport: http(rpcUrl) });
  const wallet = createWalletClient({ chain, transport: http(rpcUrl), account });
  const calls: string[] = [];

  async function handle(method: string, params: any[]): Promise<unknown> {   // eslint-disable-line @typescript-eslint/no-explicit-any
    calls.push(method);
    switch (method) {
      case "eth_requestAccounts": case "eth_accounts": return [account.address];
      case "eth_chainId": return "0x" + chainId.toString(16);
      case "net_version": return String(chainId);
      case "wallet_switchEthereumChain": case "wallet_addEthereumChain": return null;
      case "wallet_requestPermissions": case "wallet_getPermissions": return [{ parentCapability: "eth_accounts" }];
      case "eth_signTypedData_v4": {
        const td = JSON.parse(params[1]);
        const { EIP712Domain: _omit, ...types } = td.types;   // eslint-disable-line @typescript-eslint/no-unused-vars
        const message = { ...td.message };
        for (const f of types[td.primaryType]) if (/^u?int/.test(f.type)) message[f.name] = BigInt(message[f.name]);
        return account.signTypedData({ domain: { ...td.domain, chainId: Number(td.domain.chainId) }, types, primaryType: td.primaryType, message });
      }
      case "eth_sendTransaction": {
        const t = params[0];
        const value = t.value ? BigInt(t.value) : undefined;
        const gas = t.gas ? BigInt(t.gas) : ((await pub.estimateGas({ account: account.address, to: t.to, data: t.data, value })) * BigInt(12)) / BigInt(10);
        return wallet.sendTransaction({ to: t.to as Hex, data: t.data as Hex, value, gas });
      }
      default: return pub.request({ method: method as never, params: params as never });
    }
  }

  async function install(page: Page) {
    await page.exposeFunction("__mockWallet", async (method: string, params: unknown[]) => {
      try { return { ok: await handle(method, (params ?? []) as never[]) }; }
      catch (e) { return { err: { code: (e as { code?: number }).code ?? -32603, message: (e as Error).message } }; }
    });
    await page.addInitScript(() => {
      (window as unknown as { ethereum: unknown }).ethereum = {
        isMetaMask: true,
        request: async ({ method, params }: { method: string; params?: unknown[] }) => {
          const r = await (window as unknown as { __mockWallet: (m: string, p: unknown[]) => Promise<{ ok?: unknown; err?: { code: number; message: string } }> })
            .__mockWallet(method, params ?? []);
          if (r.err) throw Object.assign(new Error(r.err.message), { code: r.err.code });
          return r.ok;
        },
        on: () => {}, removeListener: () => {},
      };
    });
  }
  return { account, pub, wallet, calls, install };
}
