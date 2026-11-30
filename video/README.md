# Roski demo video

A ~70 s motion-graphics demo of roski.xyz, built with Remotion from live captures of the site.

- `SCRIPT.md`: the narration, scene by scene. Paste it into ElevenLabs.
- `capture/capture.cjs`: re-captures the eight roski.xyz screens (`node capture/capture.cjs remotion/public/shots`).
- `remotion/src/timeline.ts`: every scene's length and narration line. The only file to edit when re-timing.

## Render

```bash
cd video/remotion
npm ci
REMOTION_CHROME=/path/to/chrome-headless-shell npx remotion render RoskiDemo out/roski-demo.mp4 --codec=h264 --crf=16
```

`REMOTION_CHROME` is only needed where Remotion cannot download its own browser. Preview with `npx remotion studio`.

## Adding the ElevenLabs voiceover

1. Generate the narration from `SCRIPT.md` in ElevenLabs and save it as `remotion/public/voice.mp3`. The composition plays
   it automatically when the file exists.
2. Set each scene's `seconds` in `timeline.ts` to where that paragraph starts and ends in the audio (ElevenLabs'
   timestamps, or by ear), then render again. Captions follow the scene timing.

Figures on screen (380 contracts, 151 wallets) were read from the live API at block 12,280,133 on 2026-11-30.
