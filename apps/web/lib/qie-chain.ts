import type { ClaimNetwork } from "./wallet";

/** Minimal EIP-1193 surface of an injected wallet. */
export type Eip1193 = { request(a: { method: string; params?: unknown[] }): Promise<unknown> };
export type AddChainParams = { chainId: string; chainName: string; nativeCurrency: { name: string; symbol: string; decimals: number };
                               rpcUrls: string[]; blockExplorerUrls: string[] };

/** QIE mainnet as offered to wallets (site fix T6). */
export const QIE_MAINNET_PARAMS: AddChainParams = {
  chainId: "0x7c6", chainName: "QIE Mainnet", nativeCurrency: { name: "QIE", symbol: "QIE", decimals: 18 },
  rpcUrls: ["https://mainnet.qie.digital/api/eth-rpc"], blockExplorerUrls: ["https://mainnet.qie.digital"],
};

export function chainParams(n: ClaimNetwork): AddChainParams {
  if (n.chainId === 1990) return QIE_MAINNET_PARAMS;
  return { chainId: "0x" + n.chainId.toString(16), chainName: n.chainId === 1983 ? "QIE Testnet" : n.chainName,
           nativeCurrency: { name: "QIE", symbol: "QIE", decimals: 18 }, rpcUrls: [n.rpcUrl], blockExplorerUrls: [n.explorerUrl] };
}

const rejected = (e: unknown) => (e as { code?: number })?.code === 4001;

/**
 * wallet_addEthereumChain first; if the wallet refuses because it already knows the chain, wallet_switchEthereumChain.
 * Some wallets add without switching, so the active chain is re-read and switched explicitly if needed.
 * A user rejection (4001) is rethrown and nothing further is requested.
 */
export async function addOrSwitchChain(p: Eip1193, params: AddChainParams): Promise<"added" | "switched"> {
  const switchTo = () => p.request({ method: "wallet_switchEthereumChain", params: [{ chainId: params.chainId }] });
  try {
    await p.request({ method: "wallet_addEthereumChain", params: [params] });
  } catch (e) {
    if (rejected(e)) throw e;
    await switchTo();
    return "switched";
  }
  if (String(await p.request({ method: "eth_chainId" })).toLowerCase() !== params.chainId) await switchTo();
  return "added";
}
