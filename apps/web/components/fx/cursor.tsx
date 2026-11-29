"use client";
import { useEffect, useRef } from "react";

/**
 * Dual-layer cursor: a 7px red dot that tracks the pointer exactly, and a 30px ring that follows with inertia
 * (lerp 0.16 per frame). Both are fixed, pointer-events: none, moved only with translate3d.
 * States, read from what is under the pointer:
 * - link, button, slider, role=button/tab: ring grows to 44px with a stronger glow, the dot softens
 * - cards and map nodes: ring takes a soft red glass tint and grows a little
 * - text fields: morphs into a 2x20px red I-beam
 * - press: both compress to .82 and spring back in 140ms; leaving the window fades it out
 * Only on fine pointers with hover, and never under reduced motion; elsewhere the system cursor stays (CSS gates both).
 * The loop stops when the ring has caught up, so an idle pointer costs no frames.
 */
const INTERACTIVE = "a[href], button, summary, select, label[for], [role=button], [role=tab], [role=switch], input[type=range], input[type=checkbox], input[type=radio]";
const SURFACE = ".card, .glass, .flow-node, [data-spot]";
const TEXT = "input:not([type]), input[type=text], input[type=email], input[type=search], input[type=url], textarea, [contenteditable=true]";

export function Cursor() {
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const mq = matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    if (!mq.matches) return;
    const d = dot.current!, r = ring.current!, root = document.documentElement;
    root.dataset.cursor = "";
    let x = -100, y = -100, rx = -100, ry = -100, raf = 0;
    const loop = () => {
      rx += (x - rx) * 0.16; ry += (y - ry) * 0.16;
      r.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      raf = Math.abs(x - rx) + Math.abs(y - ry) > 0.1 ? requestAnimationFrame(loop) : 0;
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      x = e.clientX; y = e.clientY;
      d.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      const t = e.target as Element | null;
      // map nodes are buttons, but read as surfaces (glass tint), so they are checked before links
      const state = t?.closest(TEXT) ? "text" : t?.closest(".flow-node") ? "surface" : t?.closest(INTERACTIVE) ? "link" : t?.closest(SURFACE) ? "surface" : "";
      if (root.dataset.cursorState !== state) root.dataset.cursorState = state;
      root.dataset.cursorShown = "";
      kick();
    };
    const down = () => { root.dataset.cursorDown = ""; };
    const up = () => { delete root.dataset.cursorDown; };
    const leave = () => { delete root.dataset.cursorShown; };
    addEventListener("pointermove", move, { passive: true });
    addEventListener("pointerdown", down); addEventListener("pointerup", up);
    document.addEventListener("mouseleave", leave); document.addEventListener("mouseenter", () => { root.dataset.cursorShown = ""; });
    window.addEventListener("blur", leave);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("pointermove", move); removeEventListener("pointerdown", down); removeEventListener("pointerup", up);
      document.removeEventListener("mouseleave", leave); window.removeEventListener("blur", leave);
      delete root.dataset.cursor; delete root.dataset.cursorShown; delete root.dataset.cursorState;
    };
  }, []);
  return (<>
    <div ref={ring} className="cursor-ring" aria-hidden="true"><span /></div>
    <div ref={dot} className="cursor-dot" aria-hidden="true"><span /></div>
  </>);
}
