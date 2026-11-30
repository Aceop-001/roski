import { fallback, http, type HttpTransportConfig, type Transport } from "viem";

/**
 * QIE mainnet's public JSON-RPC endpoints. They answer at very different speeds (0.2 s to 1 s for the same call,
 * measured 2026-11-30) and every one allows browser requests (CORS *).
 */
export const QIE_MAINNET_RPCS = [
  "https://rpc1mainnet.qie.digital", "https://rpc2mainnet.qie.digital", "https://rpc3mainnet.qie.digital",
  "https://rpc4mainnet.qie.digital", "https://rpc5mainnet.qie.digital", "https://mainnet.qie.digital/api/eth-rpc",
] as const;

/**
 * Read transport for chain reads. On QIE mainnet: every endpoint behind viem's `fallback`, ranked by measured latency
 * and stability (re-ranked every minute), so reads go to the fastest one and fail over when one is down. The
 * configured endpoint is tried first until the ranking has data. Any other chain (testnet, local anvil): just `primary`.
 */
export function readTransport(chainId: number, primary: string, opts: HttpTransportConfig = {}): Transport {
  if (chainId !== 1990) return http(primary, opts);
  const urls = [primary, ...QIE_MAINNET_RPCS.filter((u) => u !== primary)];
  return fallback(urls.map((u) => http(u, opts)), { rank: { interval: 60_000, sampleCount: 3, timeout: 2_000 } });
}
