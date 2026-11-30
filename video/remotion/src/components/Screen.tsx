import { Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { C, F } from "../theme";
import { ARRIVE, clamp } from "./anim";
import { useSceneLength } from "./SceneLength";

/**
 * A live roski.xyz capture (3200x1800, 2x) in a browser frame. `from`/`to` are the camera at the scene's start and end:
 * zoom (1 = whole page) and focus point in % of the capture, so the camera can push into the part being narrated.
 */
export const Screen: React.FC<{
  src: string; url: string; width?: number; from?: { zoom: number; x: number; y: number }; to?: { zoom: number; x: number; y: number };
  delay?: number; tilt?: number; style?: React.CSSProperties;
}> = ({ src, url, width = 1500, from = { zoom: 1, x: 50, y: 50 }, to = from, delay = 0, tilt = 6, style }) => {
  const f = useCurrentFrame();
  const durationInFrames = useSceneLength();
  const enter = interpolate(f, [delay, delay + 26], [0, 1], { ...clamp, easing: ARRIVE });
  const cam = interpolate(f, [delay, durationInFrames], [0, 1], { ...clamp, easing: (t) => t * t * (3 - 2 * t) });
  const zoom = from.zoom + (to.zoom - from.zoom) * cam, x = from.x + (to.x - from.x) * cam, y = from.y + (to.y - from.y) * cam;
  const h = width * 9 / 16;
  return (
    <div style={{ width, borderRadius: 22, overflow: "hidden", border: `1.5px solid ${C.line}`, background: C.surface,
                  boxShadow: "0 50px 120px rgba(0,0,0,0.65), 0 0 0 1px rgba(255,46,54,0.08)",
                  opacity: enter, translate: `0px ${(1 - enter) * 60}px`, scale: 0.94 + 0.06 * enter,
                  rotate: `x ${(1 - enter) * tilt}deg`, transformPerspective: 1400, ...style } as React.CSSProperties}>
      <div style={{ height: 52, display: "flex", alignItems: "center", gap: 10, padding: "0 20px", borderBottom: `1px solid ${C.line}` }}>
        {[0, 1, 2].map((i) => <span key={i} style={{ width: 13, height: 13, borderRadius: 99, background: "rgba(239,234,231,0.18)" }} />)}
        <span style={{ marginLeft: 18, padding: "6px 18px", borderRadius: 999, background: "rgba(239,234,231,0.06)", fontFamily: F.mono, fontSize: 19, color: C.muted }}>{url}</span>
      </div>
      <div style={{ width, height: h, overflow: "hidden", position: "relative" }}>
        <Img src={staticFile(src)} style={{ position: "absolute", width: width * zoom, height: h * zoom,
             left: -(width * zoom - width) * (x / 100), top: -(h * zoom - h) * (y / 100) }} />
      </div>
    </div>
  );
};
