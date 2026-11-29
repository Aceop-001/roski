/**
 * The page's ribbon field: luminous strands fanning out of one knot, with a soft haze underneath and sparse bokeh.
 * Server-rendered, deterministic (no Math.random, so no hydration mismatch), fixed behind everything, never interactive.
 * Motion is a slow transform drift on two layers (globals.css .drift-a / .drift-b); reduced motion freezes it.
 */
const W = 1600, H = 1000;

// small deterministic PRNG so the field looks organic but renders identically on server and client
function rng(seed: number) { let s = seed; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }

function strands(n: number, seed: number, knot: [number, number], spread: number) {
  const r = rng(seed);
  return Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1) - 0.5;                     // -0.5..0.5 across the bundle
    const [kx, ky] = knot;
    const sx = -120, sy = H * (0.15 + 0.7 * (i / n)) + (r() - 0.5) * 80;
    const ex = W + 140, ey = -80 + t * spread + (r() - 0.5) * 120;
    const c1x = kx - 260 + r() * 80, c1y = ky + t * 60;
    const c2x = kx + 220 + r() * 160, c2y = ky - 260 + t * spread * 0.6;
    return { d: `M${sx} ${sy.toFixed(1)} C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${ex} ${ey.toFixed(1)}`, w: 0.6 + r() * 1.1, o: 0.25 + r() * 0.6, cool: r() < 0.22 };
  });
}

const WARM = strands(44, 7, [560, 620], 900);
const SWEEP = strands(22, 19, [1100, 260], 600);
const BOKEH = (() => { const r = rng(31); return Array.from({ length: 26 }, (_, i) => ({ x: r() * W, y: r() * H, s: 1.5 + r() * 6, cool: r() < 0.5, i })); })();

export function Ribbons() {
  return (
    <div className="ribbons" aria-hidden="true">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" className="drift-a">
        <defs>
          <linearGradient id="rb-warm" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" style={{ stopColor: "rgb(var(--glow-1))", stopOpacity: 0 }} />
            <stop offset=".38" style={{ stopColor: "rgb(var(--glow-1))", stopOpacity: .95 }} />
            <stop offset=".6" style={{ stopColor: "#ffd2c4", stopOpacity: .9 }} />
            <stop offset="1" style={{ stopColor: "rgb(var(--glow-1))", stopOpacity: 0 }} />
          </linearGradient>
          <linearGradient id="rb-cool" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" style={{ stopColor: "rgb(var(--glow-2))", stopOpacity: 0 }} />
            <stop offset=".5" style={{ stopColor: "rgb(var(--glow-2))", stopOpacity: .9 }} />
            <stop offset="1" style={{ stopColor: "rgb(var(--glow-2))", stopOpacity: 0 }} />
          </linearGradient>
          <filter id="rb-haze" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="38" /></filter>
          <filter id="rb-glow" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="2.2" /></filter>
          <radialGradient id="rb-vignette" cx=".4" cy=".55" r=".75"><stop offset=".55" style={{ stopColor: "var(--bg)", stopOpacity: 0 }} /><stop offset="1" style={{ stopColor: "var(--bg)", stopOpacity: .9 }} /></radialGradient>
        </defs>
        <g filter="url(#rb-haze)" opacity=".55">
          {WARM.filter((_, i) => i % 4 === 0).map((s, i) => <path key={i} d={s.d} fill="none" stroke={s.cool ? "url(#rb-cool)" : "url(#rb-warm)"} strokeWidth={34} />)}
        </g>
        <g filter="url(#rb-glow)" opacity=".7">
          {WARM.map((s, i) => <path key={i} d={s.d} fill="none" stroke={s.cool ? "url(#rb-cool)" : "url(#rb-warm)"} strokeWidth={s.w * 2.2} opacity={s.o * 0.6} />)}
        </g>
        <g>
          {WARM.map((s, i) => <path key={i} d={s.d} fill="none" stroke={s.cool ? "url(#rb-cool)" : "url(#rb-warm)"} strokeWidth={s.w * 0.6} opacity={s.o} />)}
        </g>
        <rect width={W} height={H} fill="url(#rb-vignette)" />
      </svg>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" className="drift-b" style={{ opacity: 0.55 }}>
        <g filter="url(#rb-glow)">
          {SWEEP.map((s, i) => <path key={i} d={s.d} fill="none" stroke={s.cool ? "url(#rb-cool)" : "url(#rb-warm)"} strokeWidth={s.w * 0.8} opacity={s.o * 0.7} />)}
        </g>
        {BOKEH.map((b) => (
          <circle key={b.i} className="twinkle" cx={b.x} cy={b.y} r={b.s}
                  style={{ ["--i" as string]: b.i, fill: b.cool ? "rgb(var(--glow-2) / .5)" : "rgb(var(--glow-1) / .45)" }} />
        ))}
      </svg>
    </div>
  );
}
