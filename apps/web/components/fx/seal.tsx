/**
 * (6) Passport seal: topographic contour line-art around the registered name, in stamp red. `animate` drops it in with
 * the .stamp-in keyframes (180 ms drop, settles at −4°). Server component: plain SVG.
 */
export function Seal({ name, verified, size = 168, animate = true }: { name: string; verified: boolean; size?: number; animate?: boolean }) {
  const rings = [0, 1, 2, 3, 4, 5, 6];
  return (
    <svg role="img" aria-label={`Roski passport seal: ${name}, ${verified ? "owner-verified" : "self-declared"}`}
         width={size} height={size} viewBox="0 0 200 200" className={animate ? "stamp-in" : undefined} style={{ transform: "rotate(-4deg)" }}>
      {rings.map((i) => (
        <rect className="stroke-accent" key={i} x={14 + i * 7} y={14 + i * 7} width={172 - i * 14} height={172 - i * 14} rx={52 - i * 5}
              fill="none" strokeOpacity={verified ? 0.9 - i * 0.08 : 0.55 - i * 0.05}
              strokeWidth={i === 0 ? 2.5 : 1} strokeDasharray={verified ? undefined : "3 3"} />
      ))}
      <text className="fill-accent" x="100" y="92" textAnchor="middle" fontSize="11" letterSpacing="2" fontFamily="JetBrains Mono Variable, monospace">ROSKI · QIE</text>
      <text className="fill-accent" x="100" y="114" textAnchor="middle" fontSize={name.length > 14 ? 13 : 17} fontWeight="700" fontFamily="Inter Tight Variable, sans-serif">{name.length > 22 ? name.slice(0, 21) + "…" : name}</text>
      <text className="fill-accent" x="100" y="132" textAnchor="middle" fontSize="9" letterSpacing="1.5" fontFamily="JetBrains Mono Variable, monospace">{verified ? "OWNER-VERIFIED" : "SELF-DECLARED"}</text>
    </svg>
  );
}
