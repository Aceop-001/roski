import { describe, it, expect } from "vitest";
import { QIE_MAINNET_PARAMS, addOrSwitchChain, chainParams } from "../lib/qie-chain";

/** A fake EIP-1193 wallet: `known` chains, current chain, optional user rejection, optional add-without-switch. */
function wallet(o: { known: string[]; current: string; rejectAdd?: boolean; addSwitches?: boolean }) {
  const calls: string[] = [];
  let current = o.current;
  return {
    calls, get current() { return current; },
    async request({ method, params }: { method: string; params?: unknown[] }) {
      calls.push(method);
      if (method === "eth_chainId") return current;
      if (method === "wallet_addEthereumChain") {
        if (o.rejectAdd) throw Object.assign(new Error("User rejected the request."), { code: 4001 });
        const id = (params![0] as { chainId: string }).chainId;
        if (o.known.includes(id)) throw Object.assign(new Error("chain already added"), { code: -32602 });
        o.known.push(id);
        if (o.addSwitches !== false) current = id;
        return null;
      }
      if (method === "wallet_switchEthereumChain") {
        const id = (params![0] as { chainId: string }).chainId;
        if (!o.known.includes(id)) throw Object.assign(new Error("Unrecognized chain"), { code: 4902 });
        current = id; return null;
      }
      throw new Error("unexpected " + method);
    },
  };
}

describe("addOrSwitchChain (site fix T6)", () => {
  it("mainnet params are exactly the brief's", () => {
    expect(QIE_MAINNET_PARAMS).toEqual({ chainId: "0x7c6", chainName: "QIE Mainnet",
      nativeCurrency: { name: "QIE", symbol: "QIE", decimals: 18 },
      rpcUrls: ["https://mainnet.qie.digital/api/eth-rpc"], blockExplorerUrls: ["https://mainnet.qie.digital"] });
    expect(chainParams({ chainId: 1990, chainName: "QIE", rpcUrl: "https://rpc1mainnet.qie.digital", explorerUrl: "https://mainnet.qie.digital", passport: "0x0000000000000000000000000000000000000001" }))
      .toEqual(QIE_MAINNET_PARAMS);
  });

  it("wallet without QIE: adds the chain, which becomes active", async () => {
    const w = wallet({ known: ["0x1"], current: "0x1" });
    expect(await addOrSwitchChain(w, QIE_MAINNET_PARAMS)).toBe("added");
    expect(w.current).toBe("0x7c6");
    expect(w.calls).toEqual(["wallet_addEthereumChain", "eth_chainId"]);
  });

  it("chain already in the wallet (add refused): falls back to wallet_switchEthereumChain", async () => {
    const w = wallet({ known: ["0x1", "0x7c6"], current: "0x1" });
    expect(await addOrSwitchChain(w, QIE_MAINNET_PARAMS)).toBe("switched");
    expect(w.current).toBe("0x7c6");
    expect(w.calls).toEqual(["wallet_addEthereumChain", "wallet_switchEthereumChain"]);
  });

  it("added but the wallet stayed on the old chain: switches explicitly", async () => {
    const w = wallet({ known: ["0x1"], current: "0x1", addSwitches: false });
    expect(await addOrSwitchChain(w, QIE_MAINNET_PARAMS)).toBe("added");
    expect(w.current).toBe("0x7c6");
    expect(w.calls).toEqual(["wallet_addEthereumChain", "eth_chainId", "wallet_switchEthereumChain"]);
  });

  it("user rejects: throws, and never asks again", async () => {
    const w = wallet({ known: ["0x1"], current: "0x1", rejectAdd: true });
    await expect(addOrSwitchChain(w, QIE_MAINNET_PARAMS)).rejects.toMatchObject({ code: 4001 });
    expect(w.calls).toEqual(["wallet_addEthereumChain"]);
  });
});
