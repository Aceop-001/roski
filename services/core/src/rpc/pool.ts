/** §9.6: start 16; every 30 s with zero 429s and p95 < 800 ms: +1 (ceiling 32); on any 429: halve (floor 8). */
export class AdaptivePool {
  size: number;
  private min: number; private max: number; private windowMs: number; private p95Limit: number;
  private now: () => number; private windowStart: number; private had429 = false; private samples: number[] = [];

  constructor(o: { start?: number; min?: number; max?: number; windowMs?: number; p95LimitMs?: number; now?: () => number } = {}) {
    this.size = o.start ?? 16; this.min = o.min ?? 8; this.max = o.max ?? 32;
    this.windowMs = o.windowMs ?? 30_000; this.p95Limit = o.p95LimitMs ?? 800;
    this.now = o.now ?? Date.now; this.windowStart = this.now();
  }
  /** Latency of one successful RPC batch. A rolling window of the last 500 feeds p95. */
  record(ms: number) { this.samples.push(ms); if (this.samples.length > 500) this.samples.shift(); }
  on429() { this.had429 = true; this.size = Math.max(this.min, Math.floor(this.size / 2)); }
  p95(): number | null {
    if (!this.samples.length) return null;
    const s = [...this.samples].sort((a, b) => a - b);
    return s[Math.min(s.length - 1, Math.ceil(0.95 * s.length) - 1)];
  }
  /** Call often; acts once per elapsed window. */
  tick() {
    if (this.now() - this.windowStart < this.windowMs) return;
    const p = this.p95();
    if (!this.had429 && p !== null && p < this.p95Limit) this.size = Math.min(this.max, this.size + 1);
    this.windowStart = this.now(); this.had429 = false;
  }
}
