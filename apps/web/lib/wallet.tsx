"use client";
import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider, createConfig, injected } from "wagmi";   // not "wagmi/connectors": that barrel pulls every connector's SDK
import { defineChain } from "viem";
import { readTransport } from "@/lib/rpc";

/** Network the claim page writes to; passed from the server at request time (one build serves testnet + mainnet). */
export type ChainNetwork = { chainId: number; chainName: string; rpcUrl: string; explorerUrl: string };
export type ClaimNetwork = ChainNetwork & { passport: `0x${string}` };

export const chainOf = (n: ChainNetwork) => defineChain({
  id: n.chainId, name: n.chainName,
  nativeCurrency: { name: "QIE", symbol: "QIE", decimals: 18 },
  rpcUrls: { default: { http: [n.rpcUrl] } },
  blockExplorers: { default: { name: "QIE Explorer", url: n.explorerUrl } },
});

/** wagmi + viem, injected connector only (§11): no WalletConnect project id, no hosted modal. */
export function WalletProvider({ network, children }: { network: ChainNetwork; children: React.ReactNode }) {
  const [state] = useState(() => {
    const chain = chainOf(network);
    return {
      config: createConfig({ chains: [chain], connectors: [injected()], transports: { [chain.id]: readTransport(network.chainId, network.rpcUrl) }, ssr: true }),
      query: new QueryClient(),
    };
  });
  return (
    <WagmiProvider config={state.config}>
      <QueryClientProvider client={state.query}>{children}</QueryClientProvider>
    </WagmiProvider>
  );
}
