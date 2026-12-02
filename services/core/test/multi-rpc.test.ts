import { describe, it, expect } from "vitest";
import { createMultiRpc } from "../src/rpc/multi.js";

/** A fake fetch per endpoint: fixed latency (ms of a fake clock) and an optional failure switch. */
function setup(spec: Record<string, { ms: number; fail?: boolean }>) {
  let clock = 0;
  const hits: string[] = [];
  const fetchImpl = (async (url: string, init: any) => {
    hits.push(url);
    const s = spec[url]!;
    clock += s.ms;
    if (s.fail) return new Response("down", { status: 502 });
    const body = JSON.parse(init.body);
    return new Response(JSON.stringify(body.map((b: any) => ({ jsonrpc: "2.0", id: b.id, result: url }))), { status: 200 });
  }) as unknown as typeof fetch;
  return { fetchImpl, hits, now: () => clock, spec };
}

describe("createMultiRpc", () => {
  it("measures every endpoint once, then sends calls to the fastest", async () => {
    const t = setup({ a: { ms: 900 }, b: { ms: 200 }, c: { ms: 850 } });
    const rpc = createMultiRpc(["a", "b", "c"], { fetchImpl: t.fetchImpl, now: t.now, exploreEvery: 1000 });
    for (let i = 0; i < 3; i++) await rpc.call("eth_blockNumber", []);   // warm-up: one call each
    expect(new Set(t.hits)).toEqual(new Set(["a", "b", "c"]));
    t.hits.length = 0;
    for (let i = 0; i < 5; i++) expect(await rpc.call("eth_blockNumber", [])).toBe("b");
    expect(t.hits).toEqual(["b", "b", "b", "b", "b"]);
  });

  it("falls back to the next endpoint when one fails, and avoids it afterwards", async () => {
    const t = setup({ a: { ms: 100 }, b: { ms: 300 } });
    const rpc = createMultiRpc(["a", "b"], { fetchImpl: t.fetchImpl, now: t.now, exploreEvery: 1000 });
    await rpc.call("x", []); await rpc.call("x", []);                   // warm-up: a is fastest
    t.spec.a!.fail = true;
    expect(await rpc.call("x", [])).toBe("b");                          // a fails, b answers in the same call
    t.hits.length = 0;
    expect(await rpc.call("x", [])).toBe("b");
    expect(t.hits).toEqual(["b"]);                                      // the failing endpoint is no longer tried first
  });

  it("re-measures the runner-up now and then, so a recovered endpoint wins again", async () => {
    const t = setup({ a: { ms: 100 }, b: { ms: 300 } });
    const rpc = createMultiRpc(["a", "b"], { fetchImpl: t.fetchImpl, now: t.now, exploreEvery: 3 });
    await rpc.call("x", []); await rpc.call("x", []);
    t.spec.a!.ms = 1000; t.spec.b!.ms = 50;                             // conditions change
    t.hits.length = 0;
    for (let i = 0; i < 30; i++) await rpc.call("x", []);
    expect(rpc.endpoints()[0]!.url).toBe("b");                        // b is now ranked fastest
    expect(t.hits.filter((h) => h === "b").length).toBe(20);   // every call except the 1-in-3 re-checks of the runner-up

  });

  it("throws only when every endpoint fails", async () => {
    const t = setup({ a: { ms: 1, fail: true }, b: { ms: 1, fail: true } });
    const rpc = createMultiRpc(["a", "b"], { fetchImpl: t.fetchImpl, now: t.now });
    await expect(rpc.call("x", [])).rejects.toThrow(/rpc http 502/);
    expect(t.hits).toEqual(["a", "b"]);
  });

  it("reports per-endpoint latency for /stats-style diagnostics", async () => {
    const t = setup({ a: { ms: 400 }, b: { ms: 200 } });
    const rpc = createMultiRpc(["a", "b"], { fetchImpl: t.fetchImpl, now: t.now });
    await rpc.call("x", []); await rpc.call("x", []);
    expect(rpc.endpoints().map((e) => [e.url, e.ms])).toEqual([["b", 200], ["a", 400]]);
  });

  it("sticky mode stays on the primary, fails over when it fails, and stays on the endpoint that works", async () => {
    const t = setup({ a: { ms: 900 }, b: { ms: 100 }, c: { ms: 50 } });
    const rpc = createMultiRpc(["a", "b", "c"], { fetchImpl: t.fetchImpl, now: t.now, sticky: true });
    for (let i = 0; i < 3; i++) expect(await rpc.call("x", [])).toBe("a");   // the primary, even though slower
    t.spec.a!.fail = true;
    expect(await rpc.call("x", [])).toBe("b");                               // fails over in the same call
    t.spec.a!.fail = false;
    t.hits.length = 0;
    expect(await rpc.call("x", [])).toBe("b");                               // and stays there
    expect(t.hits).toEqual(["b"]);
  });
});

