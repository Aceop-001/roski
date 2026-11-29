/**
 * Living cells for the Atlas: each contract is a circle whose membrane ripples and breathes in place. The cell never
 * moves; only its outline does, bounded to ±9% of its radius. Rhythm is seeded by address, so every cell is distinct
 * and identical on every load.
 */
export type CellKind = "nucleus" | "double" | "flagella" | "jelly";

/** owner-verified (2, 3) → a cell with a nucleus · self-declared (1) → double membrane · proposed (0) → flagella · no name → jelly */
export const cellKind = (tier: number | null): CellKind => (tier === 2 || tier === 3 ? "nucleus" : tier === 1 ? "double" : tier === 0 ? "flagella" : "jelly");

export function cellPhase(id: string) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) / 4294967296) * Math.PI * 2;
}

/** Membrane radius at angle θ and time t (s): two slow travelling waves, 3 and 5 lobes. */
export function membrane(r: number, theta: number, t: number, phase: number, alive = true) {
  if (!alive) return r;
  return r * (1 + 0.045 * Math.sin(3 * theta + t * 1.1 + phase) + 0.03 * Math.sin(5 * theta - t * 0.7 + phase * 1.7));
}

/** Whole-cell breathing scale, ±3%. */
export const breathe = (t: number, phase: number, alive = true) => (alive ? 1 + 0.03 * Math.sin(t * 0.9 + phase) : 1);
