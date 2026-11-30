/**
 * The /docs/architecture diagrams as self-contained, animated SVG images, rendered on request from live data. They
 * play in places that only show images (a GitHub README): motion is CSS inside the SVG, numbers come from the API at
 * request time, and nothing is pre-recorded. Fonts fall back to the viewer's system faces.
 */

export type LiveData = {
  head: number | null; indexed: number | null; lag: number | null; contracts: number | null; passports: number | null;
  gaps: number | null; reorgs: number | null; endorsements: number | null; endorsers: number | null; weighted: number | null;
};

const C = { bg: "#0a0a0b", panel: "#121214", line: "#2a2a2e", text: "#efeae7", muted: "#a79f9b", accent: "#ff2e36", good: "#4ade80", warn: "#f2b14c" };
const SANS = "'Inter Tight', Inter, -apple-system, 'Segoe UI', Roboto, sans-serif";
const MONO = "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!);
const n = (v: number | null) => (v === null ? "—" : v.toLocaleString("en-US"));
const stamp = () => new Date().toISOString().slice(11, 16) + " UTC";

function frame(w: number, h: number, title: string, foot: string, body: string, css = "") {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}. ${esc(foot)}">
<title>${esc(title)}</title>
<style>
text{font-family:${SANS};fill:${C.text}} .m{font-family:${MONO}} .mut{fill:${C.muted}}
@media (prefers-reduced-motion: reduce){*{animation:none!important}}
${css}
</style>
<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="18" fill="${C.bg}" stroke="${C.line}"/>
<circle cx="30" cy="31" r="5" fill="${C.accent}"><animate attributeName="opacity" values="1;0.25;1" dur="1.6s" repeatCount="indefinite"/></circle>
<text x="44" y="36" font-size="15" font-weight="600">${esc(title)}</text>
<text x="${w - 24}" y="36" font-size="12" text-anchor="end" class="m mut">live · roski.xyz</text>
${body}
<line x1="24" y1="${h - 44}" x2="${w - 24}" y2="${h - 44}" stroke="${C.line}"/>
<text x="24" y="${h - 20}" font-size="12.5" class="m mut">${esc(foot)}</text>
</svg>`;
}

const node = (x: number, y: number, w: number, label: string, sub: string, tone: "accent" | "good" | "plain" = "plain") =>
  `<g><rect x="${x - w / 2}" y="${y - 26}" width="${w}" height="52" rx="12" fill="${C.panel}" stroke="${tone === "accent" ? C.accent : tone === "good" ? C.good : C.line}" stroke-width="${tone === "plain" ? 1 : 1.6}"/>
<text x="${x}" y="${y - 3}" font-size="13" font-weight="650" text-anchor="middle">${esc(label)}</text>
<text x="${x}" y="${y + 14}" font-size="10" text-anchor="middle" class="m mut">${esc(sub)}</text></g>`;

/** Edge between box sides with a light that runs along it (same geometry as components/fx/flow.tsx). */
function edge(a: { x: number; y: number; w: number }, b: { x: number; y: number; w: number }, i: number, label?: string) {
  const ax = b.x > a.x + 4 ? a.x + a.w / 2 : b.x < a.x - 4 ? a.x - a.w / 2 : a.x, ay = Math.abs(b.x - a.x) > 4 ? a.y : a.y + (b.y > a.y ? 26 : -26);
  const bx = b.x > a.x + 4 ? b.x - b.w / 2 : b.x < a.x - 4 ? b.x + b.w / 2 : b.x, by = Math.abs(b.x - a.x) > 4 ? b.y : b.y + (b.y > a.y ? -26 : 26);
  const mx = (ax + bx) / 2;
  const d = Math.abs(b.x - a.x) > 4 ? `M${ax} ${ay} C ${mx} ${ay}, ${mx} ${by}, ${bx} ${by}` : `M${ax} ${ay} L ${bx} ${by}`;
  return `<path d="${d}" fill="none" stroke="${C.line}" stroke-width="1.5"/>
<path d="${d}" fill="none" stroke="${C.accent}" stroke-width="2.4" stroke-linecap="round" pathLength="100" stroke-dasharray="8 92" class="beam" style="animation-delay:${(i * 0.3).toFixed(1)}s"/>
${label ? `<text x="${(a.x + b.x) / 2}" y="${(a.y + b.y) / 2 - 8}" font-size="10" text-anchor="middle" class="m mut">${esc(label)}</text>` : ""}`;
}
const BEAM = `.beam{animation:run 2.4s linear infinite}@keyframes run{from{stroke-dashoffset:100}to{stroke-dashoffset:0}}`;

export function systemMap(d: LiveData) {
  const S = 1.15, ox = 30, oy = 50;   // the 760x300 layout of the architecture page, scaled
  const P = (id: string, x: number, y: number, w = 132) => ({ id, x: ox + x * S, y: oy + y * S, w: w * S * 0.95 });
  const N = {
    chain: P("chain", 80, 80), explorer: P("explorer", 80, 220), core: P("core", 300, 150, 150), db: P("db", 300, 260),
    web: P("web", 530, 60), sdk: P("sdk", 530, 150), badge: P("badge", 530, 240), you: P("you", 690, 150, 100),
  };
  const E: [keyof typeof N, keyof typeof N, string?][] = [["chain", "core", "blocks"], ["explorer", "core", "seed"], ["core", "db"], ["core", "web"], ["core", "sdk"],
    ["core", "badge"], ["web", "you"], ["sdk", "you"], ["badge", "you"]];
  const body = E.map(([a, b, l], i) => edge(N[a], N[b], i, l)).join("\n") +
    node(N.chain.x, N.chain.y, N.chain.w, "QIE mainnet", "chain 1990", "accent") + node(N.explorer.x, N.explorer.y, N.explorer.w, "QIE explorer", "seed + verified") +
    node(N.core.x, N.core.y, N.core.w, "Indexer + API", `#${n(d.indexed)}`) + node(N.db.x, N.db.y, N.db.w, "SQLite (WAL)", "Railway volume") +
    node(N.web.x, N.web.y, N.web.w, "Website", "Next.js · Vercel") + node(N.sdk.x, N.sdk.y, N.sdk.w, "SDK + CLI", "from a clone") +
    node(N.badge.x, N.badge.y, N.badge.w, "Badge + REST", "/api/v1") + node(N.you.x, N.you.y, N.you.w, "You", "read-only");
  return frame(940, 450, "Roski system map",
    `head #${n(d.head)} · lag ${n(d.lag)} blocks · ${n(d.contracts)} contracts · ${n(d.passports)} passports · ${stamp()}`, body, BEAM);
}

export function indexerFrontier(d: LiveData) {
  const COUNT = 12, CYCLE = 9, W = 64, G = 8, X0 = 24 + (892 - (COUNT * W + (COUNT - 1) * G)) / 2, Y = 122;
  // a fixed out-of-order completion time per batch (seconds into the cycle); the checkpoint passes batch i once 0..i are done
  const done = [0.6, 1.8, 1.1, 3.6, 2.4, 2.9, 5.1, 4.2, 4.6, 6.4, 5.7, 6.9];
  const ckpt = done.map((_, i) => Math.max(...done.slice(0, i + 1)));
  const pct = (t: number) => ((t / CYCLE) * 100).toFixed(2);
  let css = "";
  const cells = done.map((t, i) => {
    css += `@keyframes c${i}{0%,${pct(t)}%{fill:${C.panel};stroke:${C.line}}${(+pct(t) + 0.01).toFixed(2)}%,${pct(ckpt[i]!)}%{fill:#2b2b30;stroke:#77777f}` +
      `${(+pct(ckpt[i]!) + 0.01).toFixed(2)}%,96%{fill:#3a1012;stroke:${C.accent}}100%{fill:${C.panel};stroke:${C.line}}}.c${i}{animation:c${i} ${CYCLE}s steps(1,end) infinite}`;
    return `<rect class="c${i}" x="${X0 + i * (W + G)}" y="${Y}" width="${W}" height="44" rx="8" stroke-width="1.4"/>
<text x="${X0 + i * (W + G) + W / 2}" y="${Y + 27}" font-size="11" text-anchor="middle" class="m mut">${i + 1}</text>`;
  }).join("\n");
  // the checkpoint marker slides to the end of the contiguous run
  const stops = [...new Set(ckpt)].sort((a, b) => a - b);
  css += `@keyframes ck{0%{transform:translateX(0)}` + stops.map((t) => {
    const k = ckpt.filter((c) => c <= t).length;
    return `${pct(t)}%{transform:translateX(${k * (W + G)}px)}`;
  }).join("") + `96%{transform:translateX(${COUNT * (W + G)}px)}100%{transform:translateX(0)}}.ck{animation:ck ${CYCLE}s steps(1,end) infinite}`;
  const body = cells + `\n<g class="ck"><line x1="${X0 - G / 2}" y1="${Y - 14}" x2="${X0 - G / 2}" y2="${Y + 58}" stroke="${C.accent}" stroke-width="2.4"/>
<text x="${X0 - G / 2}" y="${Y - 20}" font-size="11" text-anchor="middle" class="m" fill="${C.accent}" style="fill:${C.accent}">checkpoint</text></g>
<rect x="${X0}" y="${Y + 64}" width="12" height="12" rx="3" fill="#2b2b30" stroke="#77777f"/><text x="${X0 + 20}" y="${Y + 74}" font-size="11.5" class="mut">fetched, waiting for the gap before it</text>
<rect x="${X0 + 300}" y="${Y + 64}" width="12" height="12" rx="3" fill="#3a1012" stroke="${C.accent}"/><text x="${X0 + 320}" y="${Y + 74}" font-size="11.5" class="mut">committed in order</text>
<text x="${X0}" y="${Y - 50}" font-size="12.5" class="mut">Batches of five blocks finish in any order; the checkpoint only moves over a contiguous run.</text>`;
  return frame(940, 300, "Indexer frontier",
    `checkpoint #${n(d.indexed)} · head #${n(d.head)} · lag ${n(d.lag)} · ${n(d.gaps)} gaps · ${n(d.reorgs)} reorgs (24 h) · ${stamp()}`, body, css);
}

export function claimSequence(d: LiveData) {
  const A = ["Your wallet", "roski.xyz", "BuildPassport", "Your contract"], S: [number, number, string][] = [
    [1, 0, "typed message: contract, you, name, nonce, deadline"], [0, 0, "you read every field and sign (EIP-712)"],
    [0, 2, "claim(contract, name, commit, deadline, signature)"], [2, 2, "deadline · name free · signer == you"],
    [2, 3, "owner()  — staticcall, 30k gas cap"], [3, 2, "owner == you → owner-verified, else self-declared"],
    [2, 0, "soulbound passport minted, nonce consumed"], [1, 2, "/check reads it back: passport found"]];
  const x = (i: number) => 120 + i * 233, TOP = 76, ROW = 36, CYCLE = 12, STEP = CYCLE / S.length;
  const pct = (t: number) => ((t / CYCLE) * 100).toFixed(2);
  let css = "";
  let body = A.map((a, i) => `<rect x="${x(i) - 80}" y="${TOP - 26}" width="160" height="30" rx="8" fill="${C.panel}" stroke="${C.line}"/>
<text x="${x(i)}" y="${TOP - 6}" font-size="12.5" font-weight="650" text-anchor="middle">${esc(a)}</text>
<line x1="${x(i)}" y1="${TOP + 4}" x2="${x(i)}" y2="${TOP + 22 + S.length * ROW}" stroke="${C.line}" stroke-dasharray="3 4"/>`).join("\n");
  body += S.map(([f, t, label], i) => {
    const y = TOP + 34 + i * ROW, self = f === t, s0 = i * STEP, s1 = (i + 1) * STEP;
    css += `@keyframes r${i}{0%,${pct(s0)}%{opacity:.22}${(+pct(s0) + 0.01).toFixed(2)}%,${pct(s1)}%{opacity:1}${(+pct(s1) + 0.01).toFixed(2)}%,100%{opacity:.62}}` +
      `@keyframes h${i}{0%,${pct(s0)}%{opacity:0}${(+pct(s0) + 0.01).toFixed(2)}%,${pct(s1)}%{opacity:1}${(+pct(s1) + 0.01).toFixed(2)}%,100%{opacity:0}}` +
      `.r${i}{animation:r${i} ${CYCLE}s steps(1,end) infinite}.h${i}{animation:h${i} ${CYCLE}s steps(1,end) infinite}`;
    const arrow = self ? `<path d="M${x(f)} ${y - 8} h 26 v 14 h -26" fill="none" stroke="currentColor" stroke-width="1.8"/>`
      : `<line x1="${x(f)}" y1="${y}" x2="${x(t) + (t > f ? -6 : 6)}" y2="${y}" stroke="currentColor" stroke-width="1.8"/><path d="${t > f ? `M${x(t) - 7} ${y - 4} l 7 4 l -7 4` : `M${x(t) + 7} ${y - 4} l -7 4 l 7 4`}" fill="none" stroke="currentColor" stroke-width="1.8"/>`;
    return `<rect class="h${i}" x="24" y="${y - 20}" width="892" height="${ROW - 2}" rx="8" fill="${C.accent}" fill-opacity="0.08"/>
<g class="r${i}" color="${C.text}"><g class="h${i}" color="${C.accent}">${arrow}</g>${arrow}
<text x="${self ? x(f) + 34 : (x(f) + x(t)) / 2}" y="${y - 6}" font-size="10.5" text-anchor="${self ? "start" : "middle"}" class="m">${i + 1}  ${esc(label)}</text></g>`;
  }).join("\n");
  return frame(940, 450, "Claim sequence", `${n(d.passports)} passports claimed on QIE mainnet · BuildPassport 0x3C70…b8c7 · ${stamp()}`, body, css);
}

export function weightedEndorsements(d: LiveData) {
  const flow = [{ x: 105, label: "Any wallet", sub: "endorse(target)" }, { x: 290, label: "RoskiEndorse", sub: "0x2f5E…A38b", tone: "accent" as const },
    { x: 475, label: "Indexer", sub: `${n(d.endorsements)} active` }, { x: 660, label: "Own history?", sub: "registry activity" }];
  const Y = 108;
  let body = flow.map((f, i) => (i < flow.length - 1 ? edge({ x: f.x, y: Y, w: 150 }, { x: flow[i + 1]!.x, y: Y, w: 150 }, i) : "")).join("\n");
  body += edge({ x: 660, y: Y, w: 150 }, { x: 845, y: Y - 34, w: 130 }, 3, "yes") + edge({ x: 660, y: Y, w: 150 }, { x: 845, y: Y + 40, w: 130 }, 4, "no");
  body += flow.map((f) => node(f.x, Y, 150, f.label, f.sub, f.tone)).join("\n") +
    node(845, Y - 34, 130, "Weighted", n(d.weighted), "good") + node(845, Y + 40, 130, "Total only", n((d.endorsements ?? 0) - (d.weighted ?? 0)));
  const W = [["Active wallet", "has called a registry contract", true], ["Deployer", "has deployed a registry contract", true],
    ["Fresh wallet", "no transactions before endorsing", false], ["Endorse-only", "only ever called RoskiEndorse", false]] as const;
  const CYCLE = 10;
  let css = BEAM;
  body += W.map(([t, s, ok], i) => {
    const x = 24 + i * 226, y = 196, a = ((i * CYCLE) / 4 / CYCLE) * 100, b = (((i + 1) * CYCLE) / 4 / CYCLE) * 100;
    css += `@keyframes w${i}{0%,${a.toFixed(2)}%{stroke:${C.line}}${(a + 0.01).toFixed(2)}%,${b.toFixed(2)}%{stroke:${ok ? C.good : C.muted}}${(b + 0.01).toFixed(2)}%,100%{stroke:${C.line}}}.w${i}{animation:w${i} ${CYCLE}s steps(1,end) infinite}`;
    return `<rect class="w${i}" x="${x}" y="${y}" width="214" height="78" rx="12" fill="${C.panel}" stroke-width="1.6"/>
<text x="${x + 16}" y="${y + 26}" font-size="13" font-weight="650">${esc(t)}</text><text x="${x + 16}" y="${y + 44}" font-size="10.5" class="mut">${esc(s)}</text>
<text x="${x + 16}" y="${y + 64}" font-size="10.5" class="m" style="fill:${ok ? C.good : C.muted}">${ok ? "→ weighted" : "→ total only"}</text>`;
  }).join("\n");
  body += `<text x="24" y="300" font-size="11.5" class="mut">The four wallets from services/core/test/endorse.test.ts: 4 endorsements, 2 weighted. It filters throwaway wallets; it is not proof of personhood.</text>`;
  return frame(940, 360, "Weighted endorsements",
    `${n(d.endorsements)} endorsements from ${n(d.endorsers)} wallets · ${n(d.weighted)} weighted · RoskiEndorse on QIE mainnet · ${stamp()}`, body, css);
}

export const LIVE_DIAGRAMS = { "system-map": systemMap, "indexer-frontier": indexerFrontier, "claim-sequence": claimSequence, "weighted-endorsements": weightedEndorsements } as const;
