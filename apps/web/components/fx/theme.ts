"use client";
/** Canvas effects draw with the theme's ink and stamp colours (CSS vars --ink-rgb / --stamp-rgb), re-read on theme change. */
let cache: { ink: string; stamp: string } | null = null;
const read = () => {
  const cs = getComputedStyle(document.documentElement);
  cache = { ink: cs.getPropertyValue("--ink-rgb").trim() || "11 11 12", stamp: cs.getPropertyValue("--stamp-rgb").trim() || "200 52 43" };
};
export function fx() {
  if (!cache) { read(); new MutationObserver(read).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); }
  return cache!;
}
export const ink = (a: number) => `rgb(${fx().ink} / ${a})`;
export const stamp = (a: number) => `rgb(${fx().stamp} / ${a})`;
