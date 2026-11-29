import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Roski — verifiable names for QIE contracts";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Generated once at build time. next/og reads woff/ttf, not woff2: Instrument Serif ships a .woff (no new dependency).
export default async function OpengraphImage() {
  const serif = await readFile(join(process.cwd(), "../../node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff"))
    .catch(() => readFile(join(process.cwd(), "node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff")));
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between",
                    background: "#FAF9F6", color: "#0B0B0C", padding: "72px 80px", borderTop: "14px solid #C8342B" }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontFamily: "Instrument Serif", fontSize: 168, lineHeight: 1 }}>Roski</div>
          <div style={{ fontFamily: "Instrument Serif", fontSize: 60, marginTop: 24, color: "#0B0B0C" }}>Verifiable names for QIE contracts</div>
        </div>
        <div style={{ fontSize: 28, color: "#4A4A48", letterSpacing: 1 }}>mainnet · chain 1990 · 3 verified contracts</div>
      </div>
    ),
    { ...size, fonts: [{ name: "Instrument Serif", data: serif, style: "normal", weight: 400 }] },
  );
}
