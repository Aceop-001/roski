import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { C, F } from "../theme";
import { clamp, prog } from "../components/anim";
import { Kicker } from "../components/Brand";
import { Screen } from "../components/Screen";
import { LIVE } from "../timeline";

/** 6. The Atlas, camera pushing into the busiest cluster, with the live counts ticking up. */
const Count: React.FC<{ to: number; at: number; label: string }> = ({ to, at, label }) => {
  const f = useCurrentFrame();
  const v = Math.round(interpolate(f, [at, at + 40], [0, to], { ...clamp, easing: (t) => 1 - Math.pow(1 - t, 3) }));
  return (
    <div style={{ opacity: prog(f, at - 4, at + 10) }}>
      <div style={{ fontFamily: F.mono, fontSize: 92, color: C.text, fontVariantNumeric: "tabular-nums", lineHeight: 1 }}>{v}</div>
      <div style={{ fontFamily: F.mono, fontSize: 24, color: C.muted, letterSpacing: "0.12em", textTransform: "uppercase", marginTop: 10 }}>{label}</div>
    </div>
  );
};
export const Atlas: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ padding: "110px 160px 200px", flexDirection: "row", gap: 70, alignItems: "center" }}>
      <Screen src="shots/atlas.png" url="roski.xyz/atlas" width={1220} from={{ zoom: 1.0, x: 30, y: 30 }} to={{ zoom: 1.9, x: 38, y: 38 }} />
      <div style={{ display: "flex", flexDirection: "column", gap: 44 }}>
        <Kicker style={{ opacity: prog(f, 0, 14) }}>Roski Atlas</Kicker>
        <Count to={LIVE.contracts} at={30} label="contracts" />
        <Count to={LIVE.wallets} at={70} label="wallets" />
        <div style={{ fontFamily: F.mono, fontSize: 20, color: C.muted, opacity: prog(f, 110, 130) }}>live · block {LIVE.block.toLocaleString("en-US")}</div>
      </div>
    </AbsoluteFill>
  );
};
