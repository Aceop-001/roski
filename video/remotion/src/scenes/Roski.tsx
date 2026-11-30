import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { C, F } from "../theme";
import { ARRIVE, clamp, prog } from "../components/anim";
import { Mark } from "../components/Brand";
import { Screen } from "../components/Screen";

/** 3. The brand lands, then the live home page rises behind the line. */
export const Roski: React.FC = () => {
  const f = useCurrentFrame();
  const s = interpolate(f, [0, 22], [0.4, 1], { ...clamp, easing: ARRIVE });
  const up = prog(f, 68, 110);
  return (
    <AbsoluteFill style={{ alignItems: "center" }}>
      <div style={{ position: "absolute", top: interpolate(up, [0, 1], [300, 120]), display: "flex", flexDirection: "column", alignItems: "center", gap: 30 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 30, scale: s, opacity: prog(f, 0, 10) }}>
          <Mark size={120} />
          <span style={{ fontFamily: F.sans, fontWeight: 650, fontSize: 150, letterSpacing: "-0.04em", color: C.text }}>Roski</span>
        </div>
        <div style={{ fontFamily: F.sans, fontWeight: 600, fontSize: interpolate(up, [0, 1], [74, 54]), letterSpacing: "-0.03em", color: C.text,
                      opacity: prog(f, 18, 40), translate: `0px ${(1 - prog(f, 18, 44)) * 24}px` }}>
          A name for every QIE contract you can <span style={{ fontFamily: F.serif, fontStyle: "italic", fontWeight: 400, color: C.accent }}>verify.</span>
        </div>
      </div>
      <div style={{ position: "absolute", top: 400, opacity: up }}>
        <Screen src="shots/home.png" url="roski.xyz" width={1180} delay={68} from={{ zoom: 1.05, x: 30, y: 10 }} to={{ zoom: 1.18, x: 40, y: 20 }} />
      </div>
    </AbsoluteFill>
  );
};
