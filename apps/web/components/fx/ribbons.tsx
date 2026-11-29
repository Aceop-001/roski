/**
 * The page's ribbon field: luminous strands fanning out of one knot, with a soft haze underneath and sparse bokeh.
 * Server-rendered, deterministic (no Math.random, so no hydration mismatch), fixed behind everything, never interactive.
 * Motion is a slow transform drift on two layers (globals.css .drift-a / .drift-b); reduced motion freezes it.
 */
const W = 1600, H = 1000;

// small deterministic PRNG so the field looks organic but renders identically on server and client
function rng(seed: number) { let s = seed; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }

// A comet, as in the reference (frame f1): strands rise from below the lower left, pinch through one bright knot,
// then fan out toward the top right. The upper left stays dark, so the headline never sits on a strand.
function strands(n: number, seed: number, knot: [number, number], spread: number) {
  const r = rng(seed);
  const f = (v: number) => v.toFixed(1);
  return Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1) - 0.5;                     // -0.5..0.5 across the bundle
    const [kx, ky] = knot;
    const sx = kx - 520 - r() * 220, sy = H + 60 + r() * 80;
    const c1x = kx - 300, c1y = H * 0.95 + t * 40;
    const c2x = kx - 60, c2y = ky + 50 + t * 20;
    const px = kx + t * 10, py = ky + t * 18;        // the pinch: every strand crosses within a few px of the knot
    const c4x = kx + 260 + (t + 0.5) * 240, c4y = ky - 300 + t * spread * 0.4;
    const ex = kx + 500 + (t + 0.5) * (W - kx - 300) + r() * 80, ey = -120 + (t + 0.5) * 360 + r() * 60;
    return { d: `M${f(sx)} ${f(sy)} C${f(c1x)} ${f(c1y)} ${f(c2x)} ${f(c2y)} ${f(px)} ${f(py)} S${f(c4x)} ${f(c4y)} ${f(ex)} ${f(ey)}`,
             w: 0.6 + r() * 1.1, o: 0.25 + r() * 0.6, cool: r() < 0.22 };
  });
}

// knot at 674,636 of the 1600x1000 field lands at ~39% across, ~69% down the viewport once the 140vw/140vh layer is offset,
// matching the reference knot (f1: x 0.39, y 0.69)
const WARM = strands(44, 7, [674, 636], 900);
const SWEEP = strands(22, 19, [1100, 260], 600);
const BOKEH = (() => { const r = rng(31); return Array.from({ length: 26 }, (_, i) => ({ x: r() * W, y: r() * H, s: 1.5 + r() * 6, cool: r() < 0.5, i })); })();

// every third warm strand carries a glint; durations 11-15 s and negative offsets so they never move in step
const GLINTS = (() => { const r = rng(53); return WARM.filter((_, i) => i % 3 === 0).map((s, i) => ({ i, d: s.d, w: 1.4 + r() * 1.2, dur: +(11 + r() * 4).toFixed(2), off: -(r() * 15).toFixed(2) })); })();

export function Ribbons() {
  return (
    <div className="ribbons" aria-hidden="true">
      <div className="ribbons-par">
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
          <filter id="rb-glint" x="-5%" y="-5%" width="110%" height="110%">
            <feGaussianBlur stdDeviation="3" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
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
        {/* Light travelling along the path: time-driven glints run out of the knot (11-15 s per strand, measured speed),
            scroll-driven ones are pulled back down toward it as the page scrolls. One small blur gives both their glow. */}
        <g filter="url(#rb-glint)">
          {GLINTS.map((g) => <path key={g.i} d={g.d} pathLength={1000} className="glint" strokeWidth={g.w}
                                   style={{ ["--d" as string]: `${g.dur}s`, ["--o" as string]: `${g.off}s` }} />)}
          {GLINTS.filter((g) => g.i % 2 === 0).map((g) => <path key={`s${g.i}`} d={g.d} pathLength={1000} className="glint-scroll" strokeWidth={g.w * 0.8}
                                   style={{ ["--s" as string]: g.i * 137 }} />)}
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
    </div>
  );
}
