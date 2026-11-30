import { C, F } from "../theme";

/** The Roski mark exactly as the site draws it (components/nav.tsx). */
export const Mark: React.FC<{ size?: number }> = ({ size = 26 }) => (
  <svg width={size} height={size} viewBox="0 0 26 26">
    <rect fill={C.accent} width="26" height="26" rx="7" />
    <rect x="7.5" y="7.5" width="11" height="11" rx="3" fill="none" stroke="#120807" strokeWidth="2" />
    <rect x="11" y="11" width="4" height="4" rx="1" fill="#120807" />
  </svg>
);

/** Small mono label with an accent dot, used as each scene's kicker. */
export const Kicker: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div style={{ display: "inline-flex", alignItems: "center", gap: 14, fontFamily: F.mono, fontSize: 26, letterSpacing: "0.14em", textTransform: "uppercase", color: C.muted, ...style }}>
    <span style={{ width: 10, height: 10, borderRadius: 99, background: C.accent, boxShadow: `0 0 18px ${C.accent}` }} />{children}
  </div>
);

/** Verdict chip, styled like the site's tier chips. */
export const Chip: React.FC<{ tone: "verified" | "declared" | "plain"; children: React.ReactNode; style?: React.CSSProperties }> = ({ tone, children, style }) => {
  const col = tone === "verified" ? C.accent : tone === "declared" ? C.warn : C.muted;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 12, padding: "10px 22px", borderRadius: 999, border: `2px solid ${col}`, color: col,
                   fontFamily: F.mono, fontSize: 28, letterSpacing: "0.08em", textTransform: "uppercase", whiteSpace: "nowrap", ...style }}>{children}</span>
  );
};
