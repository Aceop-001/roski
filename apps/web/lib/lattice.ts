/**
 * Roski Lattice — deterministic geometry (no simulation, no randomness).
 * The builder is a hexagonal core; each deployed contract is a plate on one of six spokes, five rings deep (30 slots,
 * matching the API cap). Plate width encodes the contract's indexed transactions and nothing else.
 */
export type LatticeTier = "owner_verified" | "self_declared" | "unnamed";
export type LatticeContract = { address: string; name: string | null; tier: LatticeTier; source_verified: boolean; transactions: number };
export type Plate = {
  contract: LatticeContract; index: number; spoke: number; ring: number; angle: number;
  x: number; y: number; w: number; transform: string; label: string | null; ariaLabel: string;
  strut: { x1: number; y1: number; x2: number; y2: number };
};

export const VIEW = { w: 640, h: 700, cx: 320, cy: 350 } as const;
export const R_HEX = 52, FACE_R = 0.866 * R_HEX, PLATE_H = 16, SLOTS = 30;
const RAD = Math.PI / 180;
const TIER_LABEL: Record<LatticeTier, string> = { owner_verified: "owner-verified", self_declared: "self-declared", unnamed: "unnamed" };
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

/** Label text for a plate: only plates at least 58 wide carry one, truncated to ~6px per character. */
export function plateLabel(name: string, w: number): string | null {
  if (w < 58) return null;
  const max = Math.floor((w - 6) / 6);
  return name.length <= max ? name : name.slice(0, max - 1) + "…";
}

export function layoutLattice(input: LatticeContract[]) {
  const sorted = [...input].sort((a, b) => b.transactions - a.transactions || (a.address < b.address ? -1 : a.address > b.address ? 1 : 0))
    .slice(0, SLOTS);
  const txMax = Math.max(0, ...sorted.map((c) => c.transactions)) || 1;
  const { cx, cy } = VIEW;
  const plates: Plate[] = sorted.map((contract, i) => {
    const spoke = (i + 4) % 6;              // start on the top spoke (270°), then clockwise
    const ring = Math.floor(i / 6);
    const angle = 30 + spoke * 60;          // spokes through the face midpoints: 30, 90, …, 330
    const t = angle * RAD, d = 88 + ring * 58;
    const x = cx + d * Math.cos(t), y = cy + d * Math.sin(t);
    const w = 34 + 26 * Math.sqrt(Math.max(0, contract.transactions) / txMax);
    const n = contract.transactions;
    return {
      contract, index: i, spoke, ring, angle, x, y, w,
      transform: `translate(${x.toFixed(2)},${y.toFixed(2)}) rotate(${angle + 90})`,   // long edge across the spoke
      label: contract.name ? plateLabel(contract.name, w) : null,
      ariaLabel: `${contract.name ?? `Unnamed contract ${short(contract.address)}`}, ${TIER_LABEL[contract.tier]}, ${n} transaction${n === 1 ? "" : "s"}`,
      // ring 0 starts at the core face; outer rings start at the outer edge of the plate below, so no strut crosses a plate
      strut: (() => { const r0 = ring === 0 ? FACE_R : 88 + (ring - 1) * 58 + PLATE_H / 2;
        return { x1: cx + r0 * Math.cos(t), y1: cy + r0 * Math.sin(t), x2: x - (PLATE_H / 2) * Math.cos(t), y2: y - (PLATE_H / 2) * Math.sin(t) }; })(),
    };
  });
  const core = {
    points: Array.from({ length: 6 }, (_, k) => `${(cx + R_HEX * Math.cos(k * 60 * RAD)).toFixed(2)},${(cy + R_HEX * Math.sin(k * 60 * RAD)).toFixed(2)}`).join(" "),
    dashed: plates.length === 0,
  };
  // the empty frame: one faint guide per spoke out to the fifth ring, and a short tangential tick at every slot
  const spokeAngles = Array.from({ length: 6 }, (_, k) => 30 + k * 60);
  const guides = {
    spokes: spokeAngles.map((a) => { const t = a * RAD, end = 88 + 4 * 58 + PLATE_H / 2;
      return { x1: cx + FACE_R * Math.cos(t), y1: cy + FACE_R * Math.sin(t), x2: cx + end * Math.cos(t), y2: cy + end * Math.sin(t) }; }),
    ticks: spokeAngles.flatMap((a, k) => Array.from({ length: 5 }, (_, ring) => ring).filter((ring) => !plates.some((p) => p.spoke === k && p.ring === ring)).map((ring) => {
      const t = a * RAD, d = 88 + ring * 58, px = -Math.sin(t) * 6, py = Math.cos(t) * 6, x = cx + d * Math.cos(t), y = cy + d * Math.sin(t);
      return { x1: x - px, y1: y - py, x2: x + px, y2: y + py };
    })),
  };
  return { plates, core, guides };
}

export const TIER_STYLE: Record<LatticeTier, { color: string; fillOpacity: number; strokeWidth: number; label: string }> = {
  owner_verified: { color: "var(--ok)", fillOpacity: 0.2, strokeWidth: 1.5, label: "Owner-verified" },
  self_declared: { color: "var(--warn)", fillOpacity: 0.2, strokeWidth: 1.5, label: "Self-declared" },
  unnamed: { color: "var(--muted)", fillOpacity: 0.12, strokeWidth: 1.25, label: "Unnamed" },
};
