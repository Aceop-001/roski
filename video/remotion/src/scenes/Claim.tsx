import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { C, F } from "../theme";
import { clamp, prog } from "../components/anim";
import { Chip, Kicker } from "../components/Brand";

/** 4. One signature, one transaction, then BuildPassport asks the contract's own owner(): two honest outcomes. */
const Node: React.FC<{ at: number; x: number; y: number; title: string; sub: string; hot?: boolean }> = ({ at, x, y, title, sub, hot }) => {
  const f = useCurrentFrame(), p = prog(f, at, at + 22);
  return (
    <div style={{ position: "absolute", left: x, top: y, width: 380, padding: "26px 30px", borderRadius: 26, background: C.surface,
                  border: `2px solid ${hot ? C.accent : C.line}`, opacity: p, scale: 0.9 + 0.1 * p, translate: `0px ${(1 - p) * 30}px`,
                  boxShadow: hot ? `0 0 60px rgba(255,46,54,${0.25 * p})` : "none" }}>
      <div style={{ fontFamily: F.sans, fontWeight: 650, fontSize: 42, color: C.text, letterSpacing: "-0.02em" }}>{title}</div>
      <div style={{ fontFamily: F.mono, fontSize: 24, color: C.muted, marginTop: 8 }}>{sub}</div>
    </div>
  );
};
const Wire: React.FC<{ at: number; d: string; color?: string; dashed?: boolean }> = ({ at, d, color = C.accent, dashed }) => {
  const f = useCurrentFrame(), p = prog(f, at, at + 24);
  return <path d={d} fill="none" stroke={color} strokeWidth={4} strokeLinecap="round" pathLength={1}
               strokeDasharray={dashed ? "0.02 0.02" : "1 1"} strokeDashoffset={dashed ? 0 : 1 - p} opacity={dashed ? p : 1} />;
};
export const Claim: React.FC = () => {
  const f = useCurrentFrame();
  const pulse = 0.5 + 0.5 * Math.sin(f / 6);
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: 160, top: 110 }}>
        <Kicker style={{ opacity: prog(f, 0, 14) }}>Claiming a name</Kicker>
        <div style={{ fontFamily: F.sans, fontWeight: 650, fontSize: 84, letterSpacing: "-0.035em", color: C.text, marginTop: 18, opacity: prog(f, 4, 26) }}>
          One signature. One transaction.
        </div>
      </div>
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <Wire at={40} d="M 500 520 L 560 520" />
        <Wire at={100} d="M 940 520 L 1000 520" />
        <Wire at={196} d="M 1380 520 C 1430 520, 1430 420, 1470 420" />
        <Wire at={262} d="M 1380 520 C 1430 520, 1430 680, 1470 680" color={C.warn} />
      </svg>
      <Node at={14} x={120} y={455} title="Your wallet" sub="signs the EIP-712 claim" />
      <Node at={60} x={560} y={455} title="One transaction" sub="claim(contract, name, …)" />
      <Node at={118} x={1000} y={455} title="BuildPassport" sub="calls contract.owner()" hot />
      <div style={{ position: "absolute", left: 1000, top: 590, width: 380, textAlign: "center", fontFamily: F.mono, fontSize: 26, color: C.accent,
                    opacity: interpolate(f, [150, 170, 250, 270], [0, 1, 1, 0], clamp) * (0.6 + 0.4 * pulse) }}>owner() == you ?</div>
      <div style={{ position: "absolute", left: 1480, top: 392, opacity: prog(f, 210, 232), scale: 0.85 + 0.15 * prog(f, 210, 236) }}>
        <Chip tone="verified">owner-verified</Chip>
        <div style={{ fontFamily: F.mono, fontSize: 22, color: C.muted, marginTop: 10, marginLeft: 8 }}>yes: it matched</div>
      </div>
      <div style={{ position: "absolute", left: 1480, top: 652, opacity: prog(f, 280, 302), scale: 0.85 + 0.15 * prog(f, 280, 306) }}>
        <Chip tone="declared">self-declared</Chip>
        <div style={{ fontFamily: F.mono, fontSize: 22, color: C.muted, marginTop: 10, marginLeft: 8 }}>no: labelled honestly</div>
      </div>
    </AbsoluteFill>
  );
};
