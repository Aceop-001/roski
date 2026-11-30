import { AbsoluteFill, useCurrentFrame } from "remotion";
import { C, F } from "../theme";
import { prog } from "../components/anim";
import { Kicker } from "../components/Brand";

/** 2. The explorer proves the source, not the owner; and two real contracts share the name "Wrapped QIE". */
const TOKENS = [
  { addr: "0x0087904d95bee9e5f24dc8852804b547981a9139", note: "source not published" },
  { addr: "0x883e3098ef144f91818037936a722b8bd448074b", note: "source published" },
];
export const Problem: React.FC = () => {
  const f = useCurrentFrame();
  const reveal = prog(f, 205, 235);
  return (
    <AbsoluteFill style={{ padding: "130px 160px", flexDirection: "row", gap: 80, alignItems: "center" }}>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 36 }}>
        <Kicker style={{ opacity: prog(f, 0, 14) }}>What an explorer shows</Kicker>
        <div style={{ opacity: prog(f, 6, 28), translate: `0px ${(1 - prog(f, 6, 34)) * 30}px`, padding: "30px 36px", borderRadius: 24,
                      border: `1.5px solid ${C.line}`, background: C.surface, fontFamily: F.mono, fontSize: 34, color: C.text }}>
          Source code <span style={{ color: C.good }}>✓ published</span>
        </div>
        <div style={{ opacity: prog(f, 70, 92), translate: `0px ${(1 - prog(f, 70, 98)) * 30}px`, padding: "30px 36px", borderRadius: 24,
                      border: `1.5px dashed ${C.accent}`, fontFamily: F.mono, fontSize: 34, color: C.text }}>
          Who stands behind it? <span style={{ color: C.accent }}>?</span>
        </div>
        <div style={{ fontFamily: F.sans, fontWeight: 650, fontSize: 92, letterSpacing: "-0.035em", lineHeight: 1.02, color: C.text,
                      opacity: prog(f, 96, 120), translate: `0px ${(1 - prog(f, 96, 126)) * 30}px` }}>
          The code is public.<br /><span style={{ fontFamily: F.serif, fontStyle: "italic", fontWeight: 400, color: C.accent }}>The owner isn't.</span>
        </div>
      </div>
      <div style={{ width: 760, display: "flex", flexDirection: "column", gap: 28 }}>
        {TOKENS.map((t, i) => {
          const p = prog(f, 150 + i * 14, 180 + i * 14);
          return (
            <div key={t.addr} style={{ opacity: p, translate: `${(1 - p) * 80}px 0px`, padding: "30px 34px", borderRadius: 24, background: C.surface,
                                       border: `1.5px solid ${reveal > 0.5 ? (i === 0 ? C.accent : C.line) : C.line}` }}>
              <div style={{ fontFamily: F.sans, fontWeight: 650, fontSize: 46, color: C.text }}>Wrapped QIE</div>
              <div style={{ fontFamily: F.mono, fontSize: 26, color: C.muted, marginTop: 6 }}>WQIE · 18 decimals</div>
              <div style={{ fontFamily: F.mono, fontSize: 24, color: C.text, marginTop: 18, opacity: reveal, filter: `blur(${(1 - reveal) * 8}px)` }}>
                {t.addr.slice(0, 6)}<span style={{ color: C.accent }}>{t.addr.slice(6, 12)}</span>{t.addr.slice(12, 22)}…{t.addr.slice(-6)}
              </div>
              <div style={{ fontFamily: F.sans, fontSize: 24, color: C.muted, marginTop: 6, opacity: reveal }}>{t.note}</div>
            </div>
          );
        })}
        <div style={{ fontFamily: F.mono, fontSize: 24, color: C.muted, opacity: prog(f, 232, 252) }}>two real QIE contracts, same name, same symbol</div>
      </div>
    </AbsoluteFill>
  );
};
