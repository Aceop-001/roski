import type { Metadata } from "next";
import Link from "next/link";
import { Seal } from "@/components/fx/seal";
import { api } from "@/lib/api";
import { EXPLORER_URL, directoryName, explorerAddress, explorerTx, fmtInt, fmtQie, identityBadge, isAddress, relTime, shortAddr, sourceBadge } from "@/lib/format";
import { TierChip } from "@/components/tier-chip";
import { Badge } from "@/components/badge";
import { CopyButton } from "@/components/copy";
import { Facts } from "@/components/facts";
import { Freshness, StaleBanner } from "@/components/freshness";
import { EmptyState, ErrorState } from "@/components/state";
import { InvalidAddress } from "@/components/invalid";
import { Endorse, type EndorseNetwork } from "@/components/endorse";
import { MAINNET_ENDORSE } from "@/lib/endorse";
import { Code } from "@/components/code";
import { SITE_URL } from "@/lib/site";
import { isReference, REFERENCE_NOTE } from "@/lib/reference";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ address: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { address } = await params;
  return { title: isAddress(address) ? shortAddr(address.toLowerCase()) : "Invalid address" };
}

/** RoskiEndorse network, read at request time (D-016). Mainnet falls back to the deployed contract; other chains need the env. */
function endorseNetwork(): EndorseNetwork | null {
  const chainId = Number(process.env["NEXT_PUBLIC_CHAIN_ID"] ?? 1990);
  const endorse = process.env["NEXT_PUBLIC_ENDORSE_ADDRESS"] ?? (chainId === 1990 ? MAINNET_ENDORSE : undefined);
  if (!endorse || !isAddress(endorse)) return null;
  return { chainId, chainName: chainId === 1990 ? "QIE" : chainId === 1983 ? "QIE Testnet" : `chain ${chainId}`,
    rpcUrl: process.env["NEXT_PUBLIC_RPC_URL"] ?? "https://mainnet.qie.digital/api/eth-rpc", explorerUrl: EXPLORER_URL,
    endorse: endorse as `0x${string}` };
}

const date = (unix: number | null) => (unix === null ? "—" : new Date(unix * 1000).toISOString().replace("T", " ").slice(0, 16) + " UTC");

export default async function Profile({ params }: Props) {
  const { address: raw } = await params;
  if (!isAddress(raw)) return <InvalidAddress raw={raw} />;
  const address = raw.toLowerCase();
  const [c, txs, stats, en] = await Promise.all([api.contract(address), api.transactions(address, 10), api.stats(), api.endorsements(address)]);

  if (!c.ok) {
    if (c.code === "not_found") return (
      <div className="pt-16">
        <p className="break-all font-mono text-xs text-muted">{address}</p>
        <EmptyState title="Not in the registry.">
          Roski seeds contracts from the QIE explorer and indexes new deployments from the last {stats.ok ? stats.data.window_hours : 72} h.
          This address is in neither. You can still <Link className="text-accent underline" href={`/check/${address}`}>check it for a passport</Link>.
        </EmptyState>
      </div>
    );
    return <div className="pt-16"><ErrorState code={c.code} message={c.message} /></div>;
  }
  const d = c.data, id = identityBadge(d.identity_status), src = sourceBadge(d.is_verified), a = d.activity, idn = d.identity, pv = d.provenance;
  const nowTs = stats.ok && stats.data.last_sync ? Math.floor(Date.parse(stats.data.last_sync) / 1000) : undefined;

  return (
    <article className="pt-10 sm:pt-14">
      <header>
        <div className="flex flex-wrap gap-1.5">
          <TierChip tier={d.tier} source={d.tier_source} />
          {isReference(address) && <span data-testid="reference-chip" title={REFERENCE_NOTE} className="inline-flex items-center whitespace-nowrap rounded-full border border-dashed border-line-strong px-2 py-0.5 font-mono text-[11px] uppercase leading-4 tracking-[0.06em] text-muted">reference</span>}
          <Endorse network={endorseNetwork()} target={address as `0x${string}`} count={en.ok ? en.data.count : 0} weighted={en.ok ? en.data.weighted : 0} />
          <Badge {...id} />{idn.ownership_verified && <Badge label="owner-verified" tone="accent" />}<Badge {...src} />
        </div>
        <h1 className={`display mt-4 break-words text-[clamp(40px,6vw,80px)] ${d.tier === null || d.tier === 0 ? "text-muted" : ""}`}>
          {directoryName(d.directory.name ?? d.name, d.tier_source) ?? <span className="text-muted">Unnamed contract</span>}
        </h1>
        <p className="mt-3 text-sm text-muted" data-testid="name-source">
          {d.tier_source === "passport" ? <>Name claimed {idn.ownership_verified ? "by the contract's owner" : "with a self-declared passport"} on {date(idn.claimed_at)}.</>
            : d.tier_source === "proposal" ? <>Name proposed {d.directory.proposer === address ? "by the contract itself" : <>by <span className="font-mono">{shortAddr(d.directory.proposer ?? "")}</span></>}
                {d.directory.proposal_block ? <> in block <span className="font-mono">{fmtInt(d.directory.proposal_block)}</span></> : null} · not verified.</>
            : d.tier_source === "derived" ? <>Name from the QIE explorer&apos;s published source · not a claim.</>
            : <>No name yet.</>}
          {isReference(address) && <span className="mt-1 block" data-testid="reference-note">{REFERENCE_NOTE} <Link href="/docs/architecture#endorse" className="underline underline-offset-4 hover:text-text">How endorsements are weighted</Link></span>}
          {(d.tier === 0 || d.tier === null) && <> <Link href={`/claim/${address}`} data-testid="claim-cta" className="text-accent underline underline-offset-4">Own this contract? Claim the name →</Link></>}
        </p>
        <p className="mt-3 flex flex-wrap items-center gap-2 font-mono text-sm text-muted">
          <span className="break-all">{address}</span><CopyButton value={address} label="Copy address" />
          <a className="text-xs hover:text-text" href={explorerAddress(address, EXPLORER_URL)} rel="noreferrer noopener" target="_blank">Explorer ↗</a>
          {pv.creator && <Link href={`/builder/${pv.creator}`} className="text-xs text-text underline underline-offset-4">View builder</Link>}
        </p>
      </header>
      <StaleBanner meta={c.meta} />

      <section aria-labelledby="activity" className="mt-12">
        <h2 id="activity" className="text-[13px] font-medium text-muted">Activity</h2>
        <dl className="mt-4 grid grid-cols-2 gap-6 sm:grid-cols-4">
          {([["Txs, last 72 h", fmtInt(a.tx_count_72h), "ours"], ["Txs, last 24 h", fmtInt(a.tx_count_24h), "ours"],
             ["Trend vs previous 24 h", a.trend ? `${a.trend.direction} · ${a.trend.prev_24h} → ${a.trend.last_24h}` : "not enough window", "ours"],
             ["Explorer lifetime txs", fmtInt(d.tx_count_explorer), "QIE explorer"]] as const).map(([k, v, s]) => (
            <div key={k} className="border-l border-line pl-4">
              <dt className="text-xs text-muted">{k}</dt>
              <dd className="mt-1 font-mono text-xl text-text tabular">{v}</dd>
              <dd className="mt-0.5 text-[10px] font-medium text-muted">{s}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 font-mono text-xs text-muted">
          Last active {a.last_active_at ? <>{relTime(a.last_active_at, nowTs)} · block #{fmtInt(d.last_active_block)}</> : "— not in the indexed window"}
        </p>
      </section>

      <div className="mt-12 grid gap-12 lg:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="txs">
          <h2 id="txs" className="text-[13px] font-medium text-muted">Latest incoming transactions</h2>
          {!txs.ok ? <p className="mt-4 font-mono text-xs text-danger">{txs.code}: {txs.message}</p>
            : txs.data.length === 0 ? <p className="mt-4 rounded-sm border border-dashed border-line px-4 py-6 text-sm text-muted">No incoming transactions in the indexed window.</p>
            : (<>
              <ol className="mt-4 divide-y divide-line border-y border-line">
                {txs.data.map((t) => (
                  <li key={t.hash} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 py-3 font-mono text-xs tabular">
                    <a href={explorerTx(t.hash, EXPLORER_URL)} target="_blank" rel="noreferrer noopener" className="truncate text-text hover:text-accent">{shortAddr(t.hash)} ↗</a>
                    <span className="text-right text-muted">{relTime(t.timestamp, nowTs)}</span>
                    <span className="text-muted">from {shortAddr(t.from)} · #{fmtInt(t.block_number)}</span>
                    <span className="text-right text-muted">{fmtQie(t.value_wei)}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-2 text-[11px] text-muted">Success/failure is not shown: {txs.data[0].status_note.replace(/ \(§2\.2\)$/, "")}.</p>
            </>)}
        </section>

        <section aria-labelledby="passport">
          <h2 id="passport" className="text-[13px] font-medium text-muted">Passport</h2>
          <div className={`mt-4 rounded-card border bg-surface p-5 ${idn.status === "claimed" ? "border-accent/40" : idn.status === "revoked" ? "border-danger/40" : "border-line"}`}>
            {idn.status === "claimed" ? (<>
              <div className="flex items-start justify-between gap-4"><p className="display text-3xl text-accent">{idn.name}</p><Seal name={idn.name ?? ""} verified={idn.ownership_verified} size={92} /></div>
              <p className="mt-2 text-sm text-muted">Held by <span className="font-mono text-text">{idn.owner ? shortAddr(idn.owner) : "—"}</span>{idn.ownership_verified ? " · owner() matched at claim" : " · self-declared"}</p>
              <p className="mt-1 text-sm text-muted">Claimed {date(idn.claimed_at)}{idn.attested ? " · attested" : ""}{idn.revocation_count ? ` · revoked ${idn.revocation_count}× before` : ""}</p>
            </>) : idn.status === "revoked" ? (<>
              <p className="display text-3xl text-danger">Revoked</p>
              <p className="mt-2 text-sm text-muted">Revoked {date(idn.revoked_at)}. Last holder <span className="font-mono text-text">{idn.owner ? shortAddr(idn.owner) : "—"}</span> is the only address that can re-claim it.</p>
            </>) : (<>
              <p className="display text-3xl text-text">No passport yet</p>
              <p className="mt-2 text-sm text-muted">If you deployed this contract, you can give it a verifiable name.</p>
              <Link href={`/claim/${address}`} className="btn-ink mt-4">Claim this contract</Link>
            </>)}
            <Link href={`/check/${address}`} className="mt-4 block text-xs text-muted underline-offset-4 hover:text-text hover:underline">Open the checker →</Link>
          </div>
        </section>
      </div>

      <section aria-labelledby="provenance" className="mt-12">
        <h2 id="provenance" className="text-[13px] font-medium text-muted">Provenance</h2>
        <div className="mt-4">
          <Facts rows={[
            ["How we found it", pv.origin === "seed_explorer" ? "explorer address list" : pv.origin === "indexer" ? "deployment seen by our indexer" : "explorer list and our indexer"],
            ["Name source", pv.name_source === "none" ? "—" : pv.name_source, pv.name_source === "explorer" ? "QIE explorer" : undefined],
            ["Source code", d.is_verified ? `published${pv.compiler_version ? " · " + pv.compiler_version : ""}` : "not published", "QIE explorer"],
            ["Source published at", date(pv.verified_at), "QIE explorer"],
            ["Proxy", pv.is_proxy === null ? "—" : pv.is_proxy ? "yes" : "no", "QIE explorer"],
            ["Creator", pv.creator ? shortAddr(pv.creator) : "— (created before our window)", pv.creator ? "our indexer" : undefined],
            ["Creation", pv.creation_tx ? <a className="hover:text-accent" href={explorerTx(pv.creation_tx, EXPLORER_URL)} target="_blank" rel="noreferrer noopener">{shortAddr(pv.creation_tx)} · #{fmtInt(pv.creation_block)} ↗</a> : "—"],
            ["Token id", <span key="t" className="break-all">{idn.token_id ?? BigInt(address).toString()}</span>],
          ]} />
        </div>
      </section>

      <section aria-labelledby="badge" className="mt-12">
        <h2 id="badge" className="text-[13px] font-medium text-muted">Badge</h2>
        <div className="mt-4 space-y-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- the live SVG itself, exactly as an embed shows it */}
          <img src={`/badge/${address}.svg`} alt={`Roski badge for ${address}`} height={20} className="h-5 w-auto" data-testid="badge-preview" />
          <Code label="markdown" code={`[![Roski](${SITE_URL}/badge/${address}.svg)](${SITE_URL}/p/${address})`} />
          <p className="text-[12.5px] text-muted">Shows the name and tier: owner-verified, self-declared or unnamed. Updates within five minutes of a change.</p>
        </div>
      </section>
      <Freshness meta={c.meta} windowHours={stats.ok ? stats.data.window_hours : null} />
    </article>
  );
}
