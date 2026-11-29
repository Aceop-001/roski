/**
 * Claim sequence diagram. Lifelines for the actors; each message lights up in turn (CSS, 9.6 s loop), so the order is
 * the animation. Server-rendered SVG, theme-aware.
 */
const ACTORS = ["Your wallet", "roski.vercel.app", "BuildPassport", "Your contract"] as const;
const STEPS: [number, number, string][] = [
  [1, 0, "1  typed message: contract, you, name, nonce, deadline"],
  [0, 0, "2  you read every field and sign (EIP-712)"],
  [0, 2, "3  claim(contract, name, commit, deadline, signature)"],
  [2, 2, "4  deadline · name free · signer == you"],
  [2, 3, "5  owner()  — staticcall, 30k gas cap"],
  [3, 2, "6  owner == you → owner-verified, else self-declared"],
  [2, 0, "7  soulbound passport minted, nonce consumed"],
  [1, 2, "8  /check reads it back: Passport found"],
];

export function Sequence() {
  const x = (i: number) => 90 + i * 193, top = 40, row = 34;
  return (
    <svg viewBox="0 0 760 340" role="img" aria-label={`Claim sequence: ${STEPS.map((s) => s[2]).join("; ")}`} className="h-auto w-full">
      {ACTORS.map((a, i) => (
        <g key={a}>
          <rect x={x(i) - 70} y={6} width="140" height="28" rx="8" className={`fill-surface ${i === 2 ? "stroke-accent" : "stroke-line"}`} />
          <text x={x(i)} y={24} textAnchor="middle" fontSize="11.5" fontWeight="650" fontFamily="Inter Tight Variable, sans-serif" className="fill-text">{a}</text>
          <line x1={x(i)} y1={34} x2={x(i)} y2={330} className="stroke-line" strokeDasharray="3 4" />
        </g>
      ))}
      {STEPS.map(([f, t, label], i) => {
        const y = top + 22 + i * row, self = f === t;
        return (
          <g key={i} className="seq-step" style={{ ["--i" as string]: i }}>
            {self
              ? <path d={`M${x(f)} ${y - 8} h 26 v 14 h -26`} fill="none" className="stroke-accent" strokeWidth="1.6" />
              : <line x1={x(f)} y1={y} x2={x(t) + (t > f ? -6 : 6)} y2={y} className="stroke-accent" strokeWidth="1.6" />}
            {!self && <path d={t > f ? `M${x(t) - 6} ${y - 4} l 6 4 l -6 4` : `M${x(t) + 6} ${y - 4} l -6 4 l 6 4`} fill="none" className="stroke-accent" strokeWidth="1.6" />}
            <text x={self ? x(f) + 34 : (x(f) + x(t)) / 2} y={y - 6} textAnchor={self ? "start" : "middle"} fontSize="10" fontFamily="JetBrains Mono Variable, monospace" className="fill-text">{label}</text>
          </g>
        );
      })}
    </svg>
  );
}
