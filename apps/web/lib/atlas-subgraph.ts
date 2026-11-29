import type { Atlas } from "@roski/shared";

/**
 * A builder's neighbourhood on the Atlas: the builder, every contract it deployed, and every wallet that called those
 * contracts, with the deploy and call links between them. Pure, so it is tested without a network.
 */
export function builderSubgraph(atlas: Atlas, builder: string): Atlas {
  const b = builder.toLowerCase();
  const deployed = new Set(atlas.links.filter((l) => l.kind === "deploy" && l.source === b).map((l) => l.target));
  const links = atlas.links.filter((l) => (l.kind === "deploy" && l.source === b) || (l.kind === "call" && deployed.has(l.target)));
  const ids = new Set([b, ...links.flatMap((l) => [l.source, l.target])]);
  const nodes = atlas.nodes.filter((n) => ids.has(n.id));
  const calls = links.filter((l) => l.kind === "call");
  return {
    nodes, links, window: atlas.window,
    totals: { contracts: nodes.filter((n) => n.kind === "contract").length, wallets: nodes.filter((n) => n.kind === "wallet").length,
      call_links: calls.length, deploy_links: links.length - calls.length, calls: calls.reduce((s, l) => s + l.count, 0) },
  };
}
