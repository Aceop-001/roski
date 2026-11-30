import { AbsoluteFill, getStaticFiles, staticFile } from "remotion";
import { Audio } from "@remotion/media";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { Backdrop } from "./components/Backdrop";
import { Caption } from "./components/Caption";
import { Finish } from "./components/Finish";
import { SceneLength } from "./components/SceneLength";
import { SCENES, TRANSITION, frames } from "./timeline";
import { Hook } from "./scenes/Hook";
import { Problem } from "./scenes/Problem";
import { Roski } from "./scenes/Roski";
import { Claim } from "./scenes/Claim";
import { Check } from "./scenes/Check";
import { Atlas } from "./scenes/Atlas";
import { Endorse } from "./scenes/Endorse";
import { Learn } from "./scenes/Learn";
import { Close } from "./scenes/Close";

const VIEWS: Record<(typeof SCENES)[number]["id"], React.FC> = { hook: Hook, problem: Problem, roski: Roski, claim: Claim, check: Check, atlas: Atlas, endorse: Endorse, learn: Learn, close: Close };

/** One scene with its backdrop and its line of narration as a caption. */
export const Scene: React.FC<{ id: (typeof SCENES)[number]["id"] }> = ({ id }) => {
  const View = VIEWS[id];
  const s = SCENES.find((x) => x.id === id)!;
  return (
    <SceneLength.Provider value={frames(s.seconds)}>
    <AbsoluteFill>
      <Backdrop intensity={id === "hook" || id === "close" ? 1.2 : 0.8} />
      <View />
      <Caption text={s.text} />
    </AbsoluteFill>
    </SceneLength.Provider>
  );
};

/** The full demo: nine scenes, short crossfades, grain and vignette over everything, and the voiceover if present. */
export const RoskiDemo: React.FC = () => {
  const hasVoice = getStaticFiles().some((f) => f.name === "voice.mp3");
  return (
    <AbsoluteFill style={{ backgroundColor: "#050505" }}>
      <TransitionSeries>
        {SCENES.flatMap((s, i) => [
          ...(i > 0 ? [<TransitionSeries.Transition key={`t${i}`} presentation={fade()} timing={linearTiming({ durationInFrames: TRANSITION })} />] : []),
          <TransitionSeries.Sequence key={s.id} name={s.id} durationInFrames={frames(s.seconds)}><Scene id={s.id} /></TransitionSeries.Sequence>,
        ])}
      </TransitionSeries>
      {hasVoice && <Audio src={staticFile("voice.mp3")} />}
      <Finish />
    </AbsoluteFill>
  );
};
