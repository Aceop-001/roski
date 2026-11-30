import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { C, F } from "../theme";
import { clamp, prog } from "../components/anim";
import { Kicker } from "../components/Brand";

const ADDR = "0x96466aff3fd5602cea0563bec105e049a56feae0";

/** 1. A raw address types itself out; the line lands on "just an address". */
export const Hook: React.FC = () => {
  const f = useCurrentFrame();
  const n = Math.round(interpolate(f, [2, 58], [0, ADDR.length], clamp));
  const caret = Math.floor(f / 8) % 2 === 0;
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", flexDirection: "column", gap: 54 }}>
      <Kicker style={{ opacity: prog(f, 0, 12) }}>QIE mainnet · chain 1990</Kicker>
      <div style={{ fontFamily: F.mono, fontSize: 64, color: C.text, letterSpacing: "0.02em", whiteSpace: "pre", width: `${ADDR.length + 1.2}ch`, textAlign: "left" }}>
        {ADDR.slice(0, n)}<span style={{ color: C.accent, opacity: caret ? 1 : 0 }}>▌</span>{" ".repeat(ADDR.length - n)}
      </div>
      <div style={{ fontFamily: F.serif, fontStyle: "italic", fontSize: 132, color: C.text, lineHeight: 1,
                    opacity: prog(f, 62, 86), translate: `0px ${(1 - prog(f, 62, 90)) * 40}px` }}>
        …just an address.
      </div>
    </AbsoluteFill>
  );
};
