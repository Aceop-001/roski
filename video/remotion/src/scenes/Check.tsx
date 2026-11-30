import { AbsoluteFill, Img, staticFile, useCurrentFrame } from "remotion";
import { C, F } from "../theme";
import { prog } from "../components/anim";
import { Kicker } from "../components/Brand";
import { Screen } from "../components/Screen";

/** 5. The live check page, then the four other ways to ask the same question, each arriving as it is named. */
const WAYS = [
  { at: 140, label: "API", body: "curl …/api/v1/check/0x9646…" },
  { at: 162, label: "SDK", body: 'resolve("0x9646…")' },
  { at: 190, label: "CLI", body: "roski.mjs check 0x9646…" },
  { at: 228, label: "Badge", badge: true },
];
export const Check: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ padding: "110px 160px 200px", flexDirection: "row", gap: 60, alignItems: "flex-start" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
        <Kicker style={{ opacity: prog(f, 0, 14) }}>No wallet needed</Kicker>
        <Screen src="shots/check.png" url="roski.xyz/check/0x9646…eae0" width={1040} from={{ zoom: 1.0, x: 0, y: 0 }} to={{ zoom: 1.32, x: 10, y: 12 }} />
      </div>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 22, paddingTop: 70 }}>
        {WAYS.map((w) => {
          const p = prog(f, w.at, w.at + 20);
          return (
            <div key={w.label} style={{ opacity: p, translate: `${(1 - p) * 60}px 0px`, padding: "22px 26px", borderRadius: 22, background: C.surface, border: `1.5px solid ${C.line}` }}>
              <div style={{ fontFamily: F.sans, fontWeight: 650, fontSize: 36, color: C.text }}>{w.label}</div>
              {w.badge
                ? <Img src={staticFile("badge-roski-demo.svg")} style={{ height: 44, marginTop: 12 }} />
                : <div style={{ fontFamily: F.mono, fontSize: 23, color: C.muted, marginTop: 8 }}>{w.body}</div>}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
