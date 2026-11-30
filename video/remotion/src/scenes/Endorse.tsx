import { AbsoluteFill, useCurrentFrame } from "remotion";
import { C, F } from "../theme";
import { prog } from "../components/anim";
import { Chip, Kicker } from "../components/Brand";
import { Screen } from "../components/Screen";

/** 7. Weighted endorsements: the walkthrough from /docs/architecture, then the rule in one line. */
export const Endorse: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ padding: "110px 160px 200px", flexDirection: "column", gap: 30 }}>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
        <div>
          <Kicker style={{ opacity: prog(f, 0, 14) }}>Weighted endorsements</Kicker>
          <div style={{ fontFamily: F.sans, fontWeight: 650, fontSize: 76, letterSpacing: "-0.035em", color: C.text, marginTop: 16, opacity: prog(f, 4, 26) }}>
            Only wallets with <span style={{ fontFamily: F.serif, fontStyle: "italic", fontWeight: 400, color: C.accent }}>their own history</span> count.
          </div>
        </div>
        <div style={{ display: "flex", gap: 16, paddingBottom: 12 }}>
          <span style={{ opacity: prog(f, 150, 170) }}><Chip tone="plain" style={{ borderColor: C.good, color: C.good }}>weighted</Chip></span>
          <span style={{ opacity: prog(f, 210, 230) }}><Chip tone="plain">total only</Chip></span>
        </div>
      </div>
      <Screen src="shots/weigh.png" url="roski.xyz/docs/architecture#endorse" width={1600} delay={16} tilt={4}
              from={{ zoom: 1.15, x: 22, y: 8 }} to={{ zoom: 1.3, x: 55, y: 12 }} />
    </AbsoluteFill>
  );
};
