import { FPS } from "./theme";

/**
 * One row per scene: how long it lasts and what the narrator says (video/SCRIPT.md).
 * Durations are estimated at ElevenLabs' default pace (~153 words/min) plus a breath. When the real voiceover
 * exists, set `seconds` from its timestamps and drop the file in public/voice.mp3; captions follow automatically.
 */
export const SCENES = [
  { id: "hook", seconds: 4.6, text: "On QIE, every smart contract is just an address." },
  { id: "problem", seconds: 9.6, text: "An explorer can show you the source code. It can't tell you who stands behind it, and anyone can copy a familiar name." },
  { id: "roski", seconds: 5.0, text: "Roski gives every QIE contract a name you can verify." },
  { id: "claim", seconds: 12.0, text: "A builder signs one message and sends one transaction. Roski asks the contract's own owner function. If it matches, the name is owner-verified. If not, it's honestly marked self-declared." },
  { id: "check", seconds: 10.4, text: "Anyone can check any contract, with no wallet: on the website, through the API, the SDK, the command line, or a badge in a README." },
  { id: "atlas", seconds: 6.2, text: "The Atlas maps all 380 contracts and every wallet that called or deployed one." },
  { id: "endorse", seconds: 11.2, text: "Wallets can endorse contracts they trust, and the ranking only counts endorsers with their own history on QIE, so a batch of throwaway wallets doesn't move it." },
  { id: "learn", seconds: 5.8, text: "Learn explains the common traps, approvals, proxies, fake tokens, using real QIE contracts." },
  { id: "close", seconds: 9.0, text: "Five contracts, live on QIE mainnet, all source-verified. Roski. Names you can verify, at roski.xyz." },
] as const;

export const TRANSITION = 12;   // frames of crossfade between scenes
export const frames = (s: number) => Math.round(s * FPS);
export const TOTAL = SCENES.reduce((n, s) => n + frames(s.seconds), 0) - TRANSITION * (SCENES.length - 1);

/** Live figures shown in the video, read from the Roski API at block 12,280,133 on 2026-11-30. */
export const LIVE = { block: 12_280_133, contracts: 380, wallets: 151, named: 15, ownerVerified: 11 };
