import type { Metadata } from "next";
import { api } from "@/lib/api";
import { fmtBlocks, fmtInt } from "@/lib/format";
import { Freshness, StaleBanner } from "@/components/freshness";
import { Vitals } from "@/components/fx/vitals";

export const metadata: Metadata = { title: "Status" };
export const dynamic = "force-dynamic";

type Row = { name: string; state: "ok" | "warn" | "down"; value: string; note: string };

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
        value: `${d.seed_status} · ${fmtInt(d.seed_contract_count)}`, note: "Contracts imported from the QIE explorer, plus a second pass for every verified contract." },
      { name: "Gaps", state: d.gaps === 0 ? "ok" : "warn", value: fmtInt(d.gaps), note: "Block ranges that failed five times and were skipped visibly." },
      { name: "Reorgs (24 h)", state: d.reorgs_24h === 0 ? "ok" : "warn", value: fmtInt(d.reorgs_24h), note: "Chain rewinds handled by the indexer." },
      { name: "RPC latency p95", state: d.rpc_p95_ms === null ? "warn" : d.rpc_p95_ms < 800 ? "ok" : d.rpc_p95_ms < 2000 ? "warn" : "down",
        value: d.rpc_p95_ms === null ? "—" : `${fmtInt(d.rpc_p95_ms)} ms`, note: "Batch latency to the QIE RPC; the pool grows only under 800 ms." },
    ];
  })();
  const worst = rows.some((r) => r.state === "down") ? "down" : rows.some((r) => r.state === "warn") ? "warn" : "ok";

  const counts = { ok: rows.filter((r) => r.state === "ok").length, total: rows.length };
  const LIGHT: Record<Row["state"], string> = { ok: "bg-good", warn: "bg-warn", down: "bg-danger" };
  const WORD: Record<Row["state"], string> = { ok: "Healthy", warn: "Needs a look", down: "Down" };

  return (
    <div className="pt-10 sm:pt-14">
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="flex items-center gap-2 text-[13px] font-medium text-muted">
            <span aria-hidden className={`h-2 w-2 rounded-full ${LIGHT[worst]} motion-safe:animate-pulse`} />System status
          </p>
          <h1 className="display mt-2 text-[clamp(40px,6vw,80px)]">{worst === "ok" ? "All systems normal." : worst === "warn" ? "Running, with warnings." : "Degraded."}</h1>
          <p className="mt-3 max-w-[56ch] text-[15px] leading-7 text-muted">
            {counts.ok} of {counts.total} checks are healthy. The trace below beats every time Roski&apos;s indexer commits a QIE block.
          </p>
        </div>
      </header>
      <StaleBanner meta={s.ok ? s.meta : null} />

      <section aria-label="Live vital signs" className="mt-8">
        <Vitals initial={s.ok
          ? { indexed_block: s.meta.indexed_block, head_block: s.data.head_block, lag_blocks: s.data.lag_blocks, rpc_p95_ms: s.data.rpc_p95_ms, last_sync: s.data.last_sync }
          : { indexed_block: null, head_block: null, lag_blocks: null, rpc_p95_ms: null, last_sync: null }} />
      </section>

      <section aria-labelledby="checks" className="mt-12">
        <h2 id="checks" className="text-[13px] font-medium text-muted">Checks</h2>
        <ul className="mt-3 grid gap-3 md:grid-cols-2">
          {rows.map((r) => (
            <li key={r.name} className="rounded-card border border-line bg-surface-a p-4 transition-[border-color] duration-200 hover:border-text/40">
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2.5 text-[15px] font-medium text-text">
                  <span aria-hidden className={`h-2.5 w-2.5 rounded-full ${LIGHT[r.state]}`} />{r.name}
                </span>
                <span className={`text-[12px] font-medium ${r.state === "ok" ? "text-good" : r.state === "warn" ? "text-warn" : "text-danger"}`}>{WORD[r.state]}</span>
              </div>
              <p className="mt-2 font-mono text-[15px] text-text tabular">{r.value}</p>
              <p className="mt-1 text-[12.5px] leading-5 text-muted">{r.note}</p>
            </li>
          ))}
        </ul>
      </section>
      <Freshness meta={s.ok ? s.meta : null} windowHours={s.ok ? s.data.window_hours : null} />
    </div>
  );
}
