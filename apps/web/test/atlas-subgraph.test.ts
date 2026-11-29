import { describe, it, expect } from "vitest";
import type { Atlas } from "@roski/shared";
import { builderSubgraph } from "../lib/atlas-subgraph";

const a = (c: string) => "0x" + c.repeat(40);
const B = a("b"), OTHER = a("o"), C1 = a("1"), C2 = a("2"), C3 = a("3"), W1 = a("a"), W2 = a("c");
const node = (id: string, kind: "contract" | "wallet") => ({ id, kind, name: null, tier: null, tier_source: null, verified: false, tx: 1, deployed: 0 });
const atlas: Atlas = {
  nodes: [node(B, "wallet"), node(OTHER, "wallet"), node(C1, "contract"), node(C2, "contract"), node(C3, "contract"), node(W1, "wallet"), node(W2, "wallet")],
  links: [
    { source: B, target: C1, kind: "deploy", count: 1 }, { source: B, target: C2, kind: "deploy", count: 1 },
    { source: OTHER, target: C3, kind: "deploy", count: 1 },
    { source: W1, target: C1, kind: "call", count: 5 }, { source: W2, target: C3, kind: "call", count: 2 }, { source: W1, target: C3, kind: "call", count: 1 },
  ],
  window: { start_block: 1, end_block: 2, hours: 72 },
  totals: { contracts: 3, wallets: 4, call_links: 3, deploy_links: 3, calls: 8 },
};

describe("builderSubgraph", () => {
  it("keeps the builder, its contracts and their callers, and nothing else", () => {
    const g = builderSubgraph(atlas, B.toUpperCase().replace("0X", "0x"));
    expect(g.nodes.map((n) => n.id).sort()).toEqual([B, C1, C2, W1].sort());
    expect(g.links).toEqual([
      { source: B, target: C1, kind: "deploy", count: 1 }, { source: B, target: C2, kind: "deploy", count: 1 },
      { source: W1, target: C1, kind: "call", count: 5 },
    ]);
    expect(g.totals).toEqual({ contracts: 2, wallets: 2, call_links: 1, deploy_links: 2, calls: 5 });
  });

  it("returns just the builder when it deployed nothing we know of", () => {
    const g = builderSubgraph(atlas, W2);
    expect(g.links).toEqual([]);
    expect(g.nodes.map((n) => n.id)).toEqual([W2]);
  });
});
