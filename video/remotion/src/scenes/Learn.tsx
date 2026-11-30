import { AbsoluteFill, useCurrentFrame } from "remotion";
import { C, F } from "../theme";
import { prog } from "../components/anim";
import { Kicker } from "../components/Brand";
import { Screen } from "../components/Screen";

/** 8. Learn: the fake-token "Try it" scene, two real contracts with the same name. */
const TOPICS = ["Approvals", "Proxies", "Fake tokens"];
export const Learn: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ padding: "110px 160px 200px", flexDirection: "row", gap: 70, alignItems: "center" }}>
      <div style={{ width: 440, display: "flex", flexDirection: "column", gap: 26 }}>
        <Kicker style={{ opacity: prog(f, 0, 14) }}>Learn</Kicker>
        {TOPICS.map((t, i) => {
          const p = prog(f, 40 + i * 18, 60 + i * 18);
          return <div key={t} style={{ opacity: p, translate: `${(1 - p) * -40}px 0px`, fontFamily: F.sans, fontWeight: 650, fontSize: 64,
                                         letterSpacing: "-0.03em", color: i === 2 ? C.warn : C.text }}>{t}</div>;
        })}
        <div style={{ fontFamily: F.mono, fontSize: 22, color: C.muted, opacity: prog(f, 110, 130) }}>each with a real QIE contract</div>
      </div>
      <Screen src="shots/learn.png" url="roski.xyz/learn/fake-token-contracts" width={1150} from={{ zoom: 1.25, x: 10, y: 6 }} to={{ zoom: 1.5, x: 14, y: 14 }} />
    </AbsoluteFill>
  );
};
