import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { useSceneLength } from "./SceneLength";
import { C, F } from "../theme";
import { clamp } from "./anim";

/**
 * Narration shown as a caption: words light up at an even pace across the scene (start 0.35 s, end 0.7 s before the
 * cut). With a real voiceover, swap in per-word timestamps from ElevenLabs.
 */
export const Caption: React.FC<{ text: string }> = ({ text }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const durationInFrames = useSceneLength();
  const words = text.split(" ");
  const start = 0.35 * fps, end = durationInFrames - 0.7 * fps;
  const per = (end - start) / words.length;
  const boxIn = interpolate(f, [0, 10], [0, 1], clamp);
  return (
    <div style={{ position: "absolute", left: 160, right: 160, bottom: 72, display: "flex", justifyContent: "center", opacity: boxIn }}>
      <p style={{ margin: 0, maxWidth: 1500, textAlign: "center", fontFamily: F.sans, fontSize: 44, lineHeight: 1.32, fontWeight: 500, letterSpacing: "-0.01em",
                  padding: "14px 28px", borderRadius: 18, background: "rgba(5,5,5,0.62)", backdropFilter: "blur(6px)" }}>
        {words.map((w, i) => {
          const t0 = start + i * per;
          const on = interpolate(f, [t0, t0 + per * 0.8], [0, 1], clamp);
          return <span key={i} style={{ color: on > 0.5 ? C.text : "rgba(239,234,231,0.32)", opacity: 0.45 + 0.55 * on }}>{w}{i < words.length - 1 ? " " : ""}</span>;
        })}
      </p>
    </div>
  );
};
