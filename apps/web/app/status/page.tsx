import type { Metadata } from "next";
import { api } from "@/lib/api";
import { fmtBlocks, fmtInt } from "@/lib/format";
import { Badge } from "@/components/badge";
import { Freshness, StaleBanner } from "@/components/freshness";
import type { Tone } from "@/lib/format";

export const metadata: Metadata = { title: "Status" };
export const dynamic = "force-dynamic";

type Row = { name: string; state: "ok" | "warn" | "down"; value: string; note: string };
const TONE: Record<Row["state"], Tone> = { ok: "ok", warn: "warn", down: "danger" };

export default async function Status() {
  const s = await api.stats();
  const rows: Row[] = !s.ok ? [{ name: "API", state: "down", value: s.code, note: s.message }] : (() => {
    const d = s.data;
    const lag = d.lag_blocks;
    return [
      { name: "API", state: "ok", value: "reachable", note: "This page was rendered from /api/v1/stats." },
      { name: "Network", state: d.chain_id === 1990 ? "ok" : d.chain_id === null ? "warn" : "down",
        value: d.chain_id === null ? "—" : `${d.chain_id === 1990 ? "QIE mainnet" : d.chain_id === 1983 ? "QIE testnet" : "chain"} · ${d.chain_id}`,
        note: "Chain id returned by the RPC (eth_chainId) when the indexer started." },
      { name: "Indexer lag", state: lag === null ? "down" : lag < 12 ? "ok" : lag <= 500 ? "warn" : "down",
        value: fmtBlocks(lag), note: "Head minus indexed block. Under 12 is healthy; over 500 marks every response stale." },
      { name: "Indexed window", state: d.indexed_through === null ? "down" : "ok",
        value: `#${fmtInt(d.window_start_block)} → #${fmtInt(d.indexed_through)}`, note: `${d.window_hours} h of blocks; activity counts only cover this range.` },
      { name: "Seed", state: d.seed_status === "complete" ? "ok" : d.seed_status === "failed" ? "down" : "warn",
        value: `${d.seed_status} · ${fmtInt(d.seed_contract_count)}`, note: "Explorer address walk + verified-contract pass (§8)." },
      { name: "Gaps", state: d.gaps === 0 ? "ok" : "warn", value: fmtInt(d.gaps), note: "Block ranges that failed five times and were skipped visibly." },
      { name: "Reorgs (24 h)", state: d.reorgs_24h === 0 ? "ok" : "warn", value: fmtInt(d.reorgs_24h), note: "Chain rewinds handled by the indexer." },
      { name: "RPC latency p95", state: d.rpc_p95_ms === null ? "warn" : d.rpc_p95_ms < 800 ? "ok" : d.rpc_p95_ms < 2000 ? "warn" : "down",
        value: d.rpc_p95_ms === null ? "—" : `${fmtInt(d.rpc_p95_ms)} ms`, note: "Batch latency to the QIE RPC; the pool grows only under 800 ms." },
    ];
  })();
  const worst = rows.some((r) => r.state === "down") ? "down" : rows.some((r) => r.state === "warn") ? "warn" : "ok";

  return (
    <div className="pt-10 sm:pt-14">
      <p className="text-xs uppercase tracking-wider text-muted">System status</p>
      <h1 className="display mt-2 text-[clamp(40px,6vw,80px)]">{worst === "ok" ? "All systems normal." : worst === "warn" ? "Running, with warnings." : "Degraded."}</h1>
      <StaleBanner meta={s.ok ? s.meta : null} />
      <ul className="mt-10 divide-y divide-line border-y border-line">
        {rows.map((r) => (
          <li key={r.name} className="grid grid-cols-1 gap-2 py-4 sm:grid-cols-[12rem_7rem_1fr] sm:items-baseline sm:gap-6">
            <span className="text-sm text-text">{r.name}</span>
            <span><Badge label={r.state === "down" ? "down" : r.state} tone={TONE[r.state]} /></span>
            <span><span className="font-mono text-sm text-text tabular">{r.value}</span><span className="mt-1 block text-xs text-muted">{r.note}</span></span>
          </li>
        ))}
      </ul>
      <Freshness meta={s.ok ? s.meta : null} windowHours={s.ok ? s.data.window_hours : null} />
    </div>
  );
}
