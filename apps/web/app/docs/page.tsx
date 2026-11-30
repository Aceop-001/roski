import type { Metadata } from "next";
import { Fragment } from "react";
import Link from "next/link";
import { api, API_URL } from "@/lib/api";
import { endpointsOf } from "@/lib/openapi";
import { Code } from "@/components/code";
import { DocPages } from "@/components/doc-shell";
import { SAFETY_NOTE } from "@/lib/verdict";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = { title: "Docs", description: "Roski API v1, TypeScript SDK, CLI and recipes — generated from the live OpenAPI document." };
export const dynamic = "force-dynamic";

const SECTIONS = [["quickstart", "Quickstart"], ["api", "API v1"], ["errors", "Errors"], ["sdk", "SDK"], ["cli", "CLI"], ["public-api", "Public API"], ["recipes", "Recipes"], ["contract", "Contract"], ["gate", "On-chain gate"]] as const;
// Real mainnet addresses, so every example URL on this page answers when pasted into a browser.
const DEMO = "0x96466aff3fd5602cea0563bec105e049a56feae0";        // roski-demo: owner-verified Roski demo passport
const PASSPORT = "0x3c70e3ae2fc985bd41d47249a4668c8bc612b8c7";    // BuildPassport
const PUBLIC_ROUTES = [
  ["GET /stats", "/stats", "Indexer + registry figures"],
  ["GET /health", "/health", "200 when the indexer is ≤ 500 blocks behind, else 503 (no envelope)"],
  ["GET /contracts", "/contracts?sort=activity&limit=5", "List, search, filter (keyset cursor)"],
  ["GET /contracts/{address}", `/contracts/${PASSPORT}`, "One contract's profile"],
  ["GET /contracts/{address}/transactions", `/contracts/${PASSPORT}/transactions?limit=5`, "Incoming transactions in the indexed window"],
  ["GET /resolve/{address}", `/resolve/${DEMO}`, "Passport, read live from chain; claimed:false + 200 when absent"],
  ["GET /check/{address}", `/check/${DEMO}`, "Verdict + look-alike name warnings"],
  ["GET /badge/{address}.svg", `/badge/${DEMO}.svg`, "SVG badge"],
  ["GET /openapi.json", "/openapi.json", "This API, as OpenAPI 3.1"],
] as const;
const GATE_SNIPPET = `interface IRoskiGate {
    function TIER_PRO() external view returns (uint8);
    function isEligible(address who, uint8 tier) external view returns (bool);
}

contract MyApp {
    IRoskiGate constant GATE = IRoskiGate(0xb3022B4736BD2AEC04F4662eB7661886C4B6F650); // QIE mainnet
    function join() external {
        require(GATE.isEligible(msg.sender, GATE.TIER_PRO()), "needs a Roski name");
    }
}`;
const ERRORS = [
  ["400", "invalid_address", "Path address is not 0x + 40 hex."], ["400", "invalid_cursor", "Cursor was not issued by this API for this sort."],
  ["400", "invalid_query", "A query parameter is out of range (e.g. limit 0)."], ["404", "not_found", "Contract not in the registry (never returned by /resolve)."],
  ["429", "rate_limited", "60 requests/min per IP, burst 20. Honour Retry-After."], ["502", "rpc_error", "Upstream chain error."],
  ["503", "indexer_unavailable", "The indexer has not committed a block yet."],
] as const;

function H2({ id, children }: { id: string; children: React.ReactNode }) {
  return <h2 id={id} className="display scroll-mt-20 text-[clamp(32px,4vw,52px)]">{children}</h2>;
}

export default async function Docs() {
  const oa = await api.openapi();
  const endpoints = oa.ok ? endpointsOf(oa.doc) : [];
  return (
    <div className="pt-10 sm:pt-14 lg:grid lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-12">
      <nav aria-label="Documentation" className="mb-8 lg:mb-0">
        <div className="sticky top-24 space-y-6">
          <DocPages current="/docs" />
          <ul className="hidden space-y-2 border-l border-line pl-3 text-sm text-muted lg:block">
            {SECTIONS.map(([id, l]) => <li key={id}><a href={`#${id}`} className="hover:text-text">{l}</a></li>)}
          </ul>
        </div>
      </nav>
      <article className="min-w-0 space-y-20">
        <header>
          <p className="text-[13px] font-medium text-muted">Documentation</p>
          <h1 className="display mt-2 text-[clamp(40px,6vw,80px)]">Build on Roski.</h1>
          <p className="mt-4 max-w-2xl text-muted">A read API over QIE contracts and their passports, a TypeScript SDK, a CLI and an SVG badge. Every response says which block it reflects.</p>
          <p className="mt-3 font-mono text-xs text-muted">Base URL used by this page: <span className="text-text">{API_URL}</span></p>
        </header>

        <section aria-labelledby="quickstart" className="space-y-5">
          <H2 id="quickstart">Quickstart</H2>
          <p className="max-w-2xl text-sm leading-6 text-muted">Ask whether a contract has a passport. Unclaimed contracts answer <span className="font-mono">claimed: false</span> with HTTP 200 — never a 404 — so you can call this for any address.</p>
          <Code label="curl" code={`curl -s ${API_URL}/resolve/${DEMO}`} />
          <Code label="Response (envelope)" code={`{
  "data": { "address": "0x…", "claimed": true, "revoked": false, "owner": "0x…", "name": "my-app",
            "name_hash": "0x…", "attested": false, "owner_verified": true, "claimed_at": 1795844664, "token_id": "…" },
  "meta": { "source": "chain", "indexed_block": 12232054, "indexed_at": "…", "stale": false,
            "partial": false, "schema": "v1", "cursor": null },
  "error": null
}`} />
          <ul className="max-w-2xl list-disc space-y-1 pl-5 text-sm text-muted">
            <li><span className="font-mono text-text">meta.indexed_block</span> is the block our indexer had committed when the answer was built.</li>
            <li><span className="font-mono text-text">meta.stale</span> is true when the indexer is more than 500 blocks behind, or when <span className="font-mono">/resolve</span> could not reach the chain and answered from its last synced copy (<span className="font-mono">source: &quot;cache&quot;</span>).</li>
            <li><span className="font-mono text-text">owner_verified</span> means the contract’s own <span className="font-mono">owner()</span> matched the claimant at claim time. Otherwise the passport is self-declared.</li>
          </ul>
        </section>

        <section aria-labelledby="api" className="space-y-5">
          <H2 id="api">API v1</H2>
          <p className="max-w-2xl text-sm leading-6 text-muted">
            Generated from the live <a className="text-accent underline underline-offset-4" href={`${API_URL}/openapi.json`}>openapi.json</a> (OpenAPI 3.1). All responses are JSON envelopes except <span className="font-mono">/health</span> and the badge. Lists use an opaque keyset <span className="font-mono">cursor</span> from <span className="font-mono">meta.cursor</span> — there are no page numbers.
          </p>
          {!oa.ok ? (
            <p role="alert" className="rounded-sm border border-danger/40 bg-danger/5 px-4 py-3 text-sm text-danger">The API’s OpenAPI document could not be loaded ({oa.message}), so the endpoint list is not shown rather than guessed.</p>
          ) : (
            <ol className="divide-y divide-line border-y border-line">
              {endpoints.map((e) => (
                <li key={e.method + e.path} className="py-5">
                  <p className="flex flex-wrap items-baseline gap-3 font-mono text-sm">
                    <span className="rounded-xs border border-accent/40 px-1.5 text-[11px] text-accent">{e.method}</span>
                    <span className="break-all text-text">{e.path}</span>
                  </p>
                  <p className="mt-2 text-sm text-muted">{e.summary}</p>
                  {e.params.length > 0 && (
                    <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 font-mono text-xs">
                      {e.params.map((p) => (<Fragment key={p.name}><dt className="text-text">{p.name}{p.required ? "" : "?"}</dt><dd className="text-muted">{p.in} · {p.type}</dd></Fragment>))}
                    </dl>
                  )}
                  <p className="mt-3 font-mono text-xs text-muted">returns <span className="text-text">{e.returns ?? "—"}</span> · status {e.statuses.join(", ")}</p>
                </li>
              ))}
            </ol>
          )}
          <p className="text-xs text-muted">Rate limit: 60 requests per minute per client IP, burst 20 (headers <span className="font-mono">X-RateLimit-Remaining</span>, <span className="font-mono">Retry-After</span>). CORS is limited to the Roski web app; call the API server-side from other origins.</p>
        </section>

        <section aria-labelledby="errors" className="space-y-5">
          <H2 id="errors">Errors</H2>
          <p className="max-w-2xl text-sm text-muted">Errors keep the envelope: <span className="font-mono">{`{"data": null, "meta": {…}, "error": {"code", "message", "retryable"}}`}</span>.</p>
          <dl className="divide-y divide-line border-y border-line">
            {ERRORS.map(([s, c, d]) => (
              <div key={c} className="grid grid-cols-[3.5rem_11rem_1fr] gap-3 py-3 text-sm max-sm:grid-cols-[3rem_1fr]">
                <dt className="font-mono text-muted">{s}</dt><dd className="font-mono text-text">{c}</dd><dd className="text-muted max-sm:col-span-2">{d}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="sdk" className="space-y-5">
          <H2 id="sdk">SDK</H2>
          <p className="max-w-2xl text-sm text-muted"><span className="font-mono">@roski/sdk</span> validates every response against the v1 schemas and throws <span className="font-mono">RoskiError</span> with the API’s error code (or <span className="font-mono">transport</span>). It reads <span className="font-mono">ROSKI_API_URL</span> at call time.</p>
          <Code label="TypeScript" code={`import { resolve, getContract, listContracts, badgeUrl, RoskiError } from "@roski/sdk";

const p = await resolve("0x…");                 // never throws not_found
if (p.claimed) console.log(p.name, p.owner, p.owner_verified ? "owner-verified" : "self-declared");

try {
  const c = await getContract("0x…");           // registry profile: activity, identity, provenance
  console.log(c.activity.tx_count_72h);
} catch (e) {
  if (e instanceof RoskiError && e.code === "not_found") console.log("not in the registry");
}

const { items, cursor } = await listContracts({ verified: true, sort: "activity", limit: 10 });
const next = cursor ? await listContracts({ verified: true, sort: "activity", limit: 10, cursor }) : null;

badgeUrl("0x…");                                 // → …/badge/0x….svg`} />
        </section>

        <section aria-labelledby="cli" className="space-y-5">
          <H2 id="cli">CLI</H2>
          <p className="max-w-[68ch] text-[15px] leading-7 text-muted">The CLI and SDK are not on npm yet. Run them from a clone: <code className="font-mono text-text">git clone https://github.com/Aceop-001/roski &amp;&amp; cd roski &amp;&amp; npm ci</code>. They talk to the live API by default.</p>
          <Code label="shell" code={`node packages/cli/bin/roski.mjs resolve 0x…   # name, owner, attested
node packages/cli/bin/roski.mjs check 0x…     # one verdict: found / revoked / none
node packages/cli/bin/roski.mjs list --verified --limit 10`} />
          <dl className="divide-y divide-line border-y border-line text-sm">
            {([["0", "success — every check verdict, every list"], ["1", "not_found — resolve found no live passport, or the API answered 404"], ["2", "transport error, invalid address or usage error"]] as const).map(([c, d]) => (
              <div key={c} className="grid grid-cols-[4rem_1fr] gap-3 py-3"><dt className="font-mono text-text">exit {c}</dt><dd className="text-muted">{d}</dd></div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="public-api" className="space-y-5">
          <H2 id="public-api">Public API</H2>
          <p className="max-w-2xl text-sm leading-6 text-muted">The read-only endpoints this site itself uses. They are served by the Roski API at <span className="font-mono text-text">{API_URL}</span>, not under this site&apos;s domain. Rate limit: 60 requests/min per IP, burst 20. Every example below is a real mainnet address.</p>
          <ol className="divide-y divide-line border-y border-line">
            {PUBLIC_ROUTES.map(([route, path, what]) => (
              <li key={route} className="grid gap-2 py-4 md:grid-cols-[16rem_1fr]">
                <div><p className="font-mono text-sm text-text">{route}</p><p className="mt-1 text-xs text-muted">{what}</p></div>
                <div className="min-w-0"><Code label="curl" code={`curl -s "${API_URL}${path}"`} /></div>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="recipes" className="space-y-8">
          <H2 id="recipes">Recipes</H2>
          <div className="space-y-3">
            <h3 className="text-lg text-text">Show a badge in your README</h3>
            {/* eslint-disable-next-line @next/next/no-img-element -- the live SVG, as the snippet below embeds it */}
            <img src={`/badge/${DEMO}.svg`} alt="Roski badge for the roski-demo contract" height={20} className="h-5 w-auto" />
            <Code label="markdown" code={`[![Roski](${SITE_URL}/badge/${DEMO}.svg)](${SITE_URL}/p/${DEMO})`} />
            <p className="text-sm text-muted">Name and tier on a flat chip: <span className="font-mono">owner-verified</span>, <span className="font-mono">self-declared</span> or <span className="font-mono">unnamed</span>. Any address answers 200. Names over 22 characters are shortened with an ellipsis. Cached 60 s in browsers, 300 s at the CDN.</p>
          </div>
          <div className="space-y-3">
            <h3 className="text-lg text-text">Gate a deploy script on a live passport</h3>
            <Code label="shell" code={`node packages/cli/bin/roski.mjs resolve "$CONTRACT" > /dev/null || { echo "no live Roski passport for $CONTRACT"; exit 1; }`} />
          </div>
          <div className="space-y-3">
            <h3 className="text-lg text-text">Check before you interact</h3>
            <Code label="TypeScript" code={`const p = await resolve(target);
if (!p.claimed) warn(p.revoked ? "passport revoked" : "no passport — nobody has vouched for this contract");
else if (!p.owner_verified) warn("passport is self-declared");`} />
            <p className="text-sm text-muted">{SAFETY_NOTE}</p>
          </div>
          <div className="space-y-3">
            <h3 className="text-lg text-text">Claim your contract</h3>
            <p className="max-w-2xl text-sm leading-6 text-muted">Open <span className="font-mono">/claim/&lt;address&gt;</span> with the wallet that controls the contract. You sign one EIP-712 message (domain <span className="font-mono">Roski / 1 / chainId / passport</span>, type <span className="font-mono">Claim(address contractAddr,address claimant,string name,bytes32 commitHash,uint256 nonce,uint256 deadline)</span>) and send one transaction. Names are 1–64 characters of <span className="font-mono">a–z 0–9 -</span>, unique across Roski.</p>
          </div>
        </section>

        <section aria-labelledby="contract" className="space-y-5">
          <H2 id="contract">Contract</H2>
          <p className="max-w-2xl text-sm leading-6 text-muted"><span className="font-mono">BuildPassport</span> is a soulbound ERC-721 (ERC-5192 <span className="font-mono">locked</span> = true for every token). The token id is <span className="font-mono">uint256(uint160(contract))</span>. Revoking burns the token and frees the name; only the last holder can re-claim, which re-mints the same id.</p>
          <dl className="divide-y divide-line border-y border-line text-sm">
            {([["QIE mainnet (1990)", "0x3C70e3ae2Fc985BD41d47249a4668c8Bc612b8c7", "https://mainnet.qie.digital/address/0x3C70e3ae2Fc985BD41d47249a4668c8Bc612b8c7"],
               ["QIE testnet (1983)", "0xdF5C43c7667a76EbEDAE202d2cA7C494f385b598", "https://testnet.qie.digital/address/0xdF5C43c7667a76EbEDAE202d2cA7C494f385b598"]] as const).map(([k, v, href]) => (
              <div key={k} className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-[12rem_1fr]"><dt className="text-muted">{k}</dt>
                <dd className="break-all font-mono text-text">{href ? <a className="hover:text-accent" href={href} target="_blank" rel="noreferrer noopener">{v} ↗</a> : v}</dd></div>
            ))}
          </dl>
          <p className="text-sm text-muted">Live system health: <Link href="/status" className="text-accent underline underline-offset-4">/status</Link>.</p>
        </section>

        <section aria-labelledby="gate" className="space-y-5">
          <H2 id="gate">On-chain gate</H2>
          <p className="max-w-2xl text-sm leading-6 text-muted"><span className="font-mono">RoskiGate</span> lets your contract check a caller in one read. It has no storage, no owner and no setters. <span className="font-mono">isEligible</span> never reverts: a dependency that reverts, runs out of its 30,000-gas cap or answers garbage counts as <span className="font-mono">false</span>.</p>
          <Code label="Solidity" code={GATE_SNIPPET} />
          <dl className="divide-y divide-line border-y border-line text-sm">
            {([["1 · Named", "a live BuildPassport name for the address (a claimed, unrevoked contract) or a ValidatorNames name for the key"],
               ["2 · Pro", "named, and a QUSDC balance ≥ 25 QUSDC"],
               ["3 · Protocol", "Pro, and a QIE ID or a validator name"],
               ["any other id", "false"]] as const).map(([k, v]) => (
              <div key={k} className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-[12rem_1fr]"><dt className="font-mono text-text">{k}</dt><dd className="text-muted">{v}</dd></div>
            ))}
          </dl>
          <dl className="divide-y divide-line border-y border-line text-sm">
            {([["RoskiGate · mainnet", "0xb3022B4736BD2AEC04F4662eB7661886C4B6F650", "https://mainnet.qie.digital/address/0xb3022B4736BD2AEC04F4662eB7661886C4B6F650"],
               ["ValidatorNames · mainnet", "0x2035dCe456B5B74C563a86FbDB036541b2bE1CA6", "https://mainnet.qie.digital/address/0x2035dCe456B5B74C563a86FbDB036541b2bE1CA6"]] as const).map(([k, v, href]) => (
              <div key={k} className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-[12rem_1fr]"><dt className="text-muted">{k}</dt>
                <dd className="break-all font-mono text-text">{href ? <a className="hover:text-accent" href={href} target="_blank" rel="noreferrer noopener">{v} ↗</a> : v}</dd></div>
            ))}
          </dl>
          <p className="max-w-2xl text-sm leading-6 text-muted">On mainnet the gate reads QUSDC <span className="font-mono">0x3F43…5DA5</span> (6 decimals; 25 QUSDC = 25,000,000 units) and the QIE ID reverse resolver <span className="font-mono">0x76ec…171e</span>. All three contracts are source-verified on the QIE explorer. An externally owned account that holds a passport is not itself named; the name belongs to the contract.</p>
        </section>
      </article>
    </div>
  );
}
