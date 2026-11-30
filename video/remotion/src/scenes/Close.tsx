import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { C, F } from "../theme";
import { ARRIVE, clamp, prog } from "../components/anim";
import { Mark } from "../components/Brand";

/** 9. The five mainnet contracts, each source-verified, then the sign-off. */
const CONTRACTS = [
  ["BuildPassport", "0x3C70…b8c7"], ["ValidatorNames", "0x2035…1CA6"], ["RoskiGate", "0xb302…F650"],
  ["RoskiDirectory", "0x7830…0294"], ["RoskiEndorse", "0x2f5E…A38b"],
];
export const Close: React.FC = () => {
  const f = useCurrentFrame();
  const out = interpolate(f, [128, 146], [1, 0], { ...clamp, easing: ARRIVE });
  const sign = prog(f, 140, 170);
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
      <div style={{ position: "absolute", display: "flex", flexDirection: "column", gap: 18, opacity: out, scale: 0.96 + 0.04 * out }}>
        <div style={{ fontFamily: F.mono, fontSize: 24, color: C.muted, letterSpacing: "0.14em", textTransform: "uppercase", marginBottom: 10, opacity: prog(f, 0, 14) }}>
          Live on QIE mainnet · chain 1990
        </div>
        {CONTRACTS.map(([n, a], i) => {
          const p = prog(f, 8 + i * 12, 30 + i * 12);
          return (
            <div key={n} style={{ width: 1000, display: "flex", justifyContent: "space-between", alignItems: "center", padding: "20px 30px", borderRadius: 20,
                                  background: C.surface, border: `1.5px solid ${C.line}`, opacity: p, translate: `0px ${(1 - p) * 30}px` }}>
              <span style={{ fontFamily: F.sans, fontWeight: 650, fontSize: 40, color: C.text }}>{n}</span>
              <span style={{ fontFamily: F.mono, fontSize: 26, color: C.muted }}>{a}</span>
              <span style={{ fontFamily: F.mono, fontSize: 24, color: C.good, opacity: prog(f, 70 + i * 8, 84 + i * 8) }}>✓ source verified</span>
            </div>
          );
        })}
      </div>
      <div style={{ position: "absolute", display: "flex", flexDirection: "column", alignItems: "center", gap: 34, opacity: sign, scale: 0.92 + 0.08 * sign }}>
        <div style={{ display: "flex", alignItems: "center", gap: 30 }}>
          <Mark size={130} />
          <span style={{ fontFamily: F.sans, fontWeight: 650, fontSize: 170, letterSpacing: "-0.045em", color: C.text }}>Roski</span>
        </div>
        <div style={{ fontFamily: F.serif, fontStyle: "italic", fontSize: 96, color: C.text }}>Names you can <span style={{ color: C.accent }}>verify.</span></div>
        <div style={{ marginTop: 10, padding: "16px 40px", borderRadius: 999, background: C.accent, color: "#120807", fontFamily: F.sans, fontWeight: 700, fontSize: 48,
                      opacity: prog(f, 175, 195) }}>roski.xyz</div>
      </div>
    </AbsoluteFill>
  );
};
