import { Composition, Folder } from "remotion";
import { fontsReady } from "./fonts";
import { RoskiDemo, Scene } from "./RoskiDemo";
import { SCENES, TOTAL, frames } from "./timeline";
import { FPS } from "./theme";

void fontsReady;

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="RoskiDemo" component={RoskiDemo} width={1920} height={1080} fps={FPS} durationInFrames={TOTAL} />
    <Folder name="Scenes">
      {SCENES.map((s) => (
        <Composition key={s.id} id={`scene-${s.id}`} component={() => <Scene id={s.id} />} width={1920} height={1080} fps={FPS} durationInFrames={frames(s.seconds)} />
      ))}
    </Folder>
  </>
);
