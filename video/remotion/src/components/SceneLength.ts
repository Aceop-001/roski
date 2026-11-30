import { createContext, useContext } from "react";
import { useVideoConfig } from "remotion";

/**
 * Inside a <TransitionSeries.Sequence>, useVideoConfig().durationInFrames is the whole video's length, not the scene's.
 * Scenes publish their own length here; captions and camera moves read it.
 */
export const SceneLength = createContext<number | null>(null);
export const useSceneLength = () => {
  const own = useContext(SceneLength);
  const { durationInFrames } = useVideoConfig();
  return own ?? durationInFrames;
};
