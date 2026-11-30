import { loadFont } from "@remotion/fonts";
import { staticFile } from "remotion";

/** The site's fonts, loaded from public/fonts (copied from apps/web's @fontsource packages). */
export const fontsReady = Promise.all([
  loadFont({ family: "Inter Tight", url: staticFile("fonts/inter-tight-latin-wght-normal.woff2"), weight: "100 900" }),
  loadFont({ family: "JetBrains Mono", url: staticFile("fonts/jetbrains-mono-latin-wght-normal.woff2"), weight: "100 800" }),
  loadFont({ family: "Instrument Serif", url: staticFile("fonts/instrument-serif-latin-400-normal.woff2"), weight: "400" }),
  loadFont({ family: "Instrument Serif", url: staticFile("fonts/instrument-serif-latin-400-italic.woff2"), weight: "400", style: "italic" }),
]);
