import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { C } from "../theme";

/** Layer 1: obsidian ground, two slow red glows (the site's light stream, abstracted), and a faint dot grid. */
export const Backdrop: React.FC<{ intensity?: number }> = ({ intensity = 1 }) => {
  const f = useCurrentFrame();
  const x1 = interpolate(Math.sin(f / 90), [-1, 1], [55, 80]), y1 = interpolate(Math.cos(f / 110), [-1, 1], [10, 35]);
  const x2 = interpolate(Math.cos(f / 120), [-1, 1], [5, 30]), y2 = interpolate(Math.sin(f / 100), [-1, 1], [70, 95]);
  return (
    <AbsoluteFill style={{ backgroundColor: C.bg }}>
      <AbsoluteFill style={{ opacity: 0.55 * intensity, background: `radial-gradient(48% 55% at ${x1}% ${y1}%, rgba(255,46,54,0.55), transparent 70%)` }} />
      <AbsoluteFill style={{ opacity: 0.35 * intensity, background: `radial-gradient(40% 45% at ${x2}% ${y2}%, rgba(225,29,72,0.5), transparent 70%)` }} />
      <AbsoluteFill style={{ opacity: 0.18, backgroundImage: "radial-gradient(rgba(239,234,231,0.55) 1px, transparent 1.4px)", backgroundSize: "36px 36px", backgroundPosition: `${(f * 0.15) % 36}px 0px` }} />
    </AbsoluteFill>
  );
};
