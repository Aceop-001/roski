"use client";
import { useEffect, useRef } from "react";

/**
 * The page background: a pre-rendered red light stream (public/bg/stream.mp4, 1280x720, 240 frames) whose timeline is
 * driven by scroll position. Top of the page shows the first frame, the bottom the last; scrolling up plays it back.
 *
 * - Every frame of the video is a keyframe, so a seek decodes exactly one frame.
 * - The file is fetched once into memory (blob URL), so seeks never wait on the network.
 * - Scroll position is the source of truth. One seek is in flight at a time; if the page moved on meanwhile, the next
 *   seek goes straight to the latest position, so the stream never trails behind the scroll.
 * - The first frame is a plain <img> rendered by the server: correct on first paint, without JS, and under reduced
 *   motion, on phones and tablets, with data saver on, or on 2g/3g (where the video is never loaded).
 */
const SRC = "/bg/stream.mp4";
const FRAMES = 240;

export function ScrollStream() {
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const v = video.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // 3.8 MB is too much to spend on decoration on phones, with data saver on, or on a slow link: the still stays
    const net = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (!matchMedia("(min-width: 768px) and (pointer: fine)").matches || net?.saveData || /(^|-)(2g|3g)$/.test(net?.effectiveType ?? "")) return;
    let url = "", seeking = false, queued = false, alive = true, dur = 0;
    const ctl = new AbortController();

    const target = () => {
      const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      const p = Math.min(1, Math.max(0, scrollY / max));
      // land on frame centres so the decoder never straddles two frames
      const f = Math.round(p * (FRAMES - 1));
      return ((f + 0.5) / FRAMES) * dur;
    };
    const seek = () => {
      queued = false;
      if (!dur || seeking) return;
      const t = target();
      if (Math.abs(v.currentTime - t) < 0.5 / (FRAMES / dur)) return;   // already showing this frame
      seeking = true; v.currentTime = t;
    };
    const onSeeked = () => { seeking = false; if (!v.dataset.ready) v.dataset.ready = ""; seek(); };
    const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(seek); } };

    fetch(SRC, { signal: ctl.signal })
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
      .then((b) => {
        if (!alive) return;
        url = URL.createObjectURL(b);
        v.addEventListener("loadedmetadata", () => { dur = v.duration; seeking = false; seek(); }, { once: true });
        v.src = url;
      })
      .catch(() => { /* no video: the first-frame image stays, which is a correct static background */ });

    v.addEventListener("seeked", onSeeked);
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => {
      alive = false; ctl.abort();
      v.removeEventListener("seeked", onSeeked); removeEventListener("scroll", onScroll); removeEventListener("resize", onScroll);
      v.removeAttribute("src"); v.load();
      if (url) URL.revokeObjectURL(url);
    };
  }, []);

  return (
    <div className="stream" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element -- decorative full-bleed still; next/image adds nothing here */}
      <img className="stream-still" src="/bg/stream-0.webp" alt="" width={1280} height={720} decoding="async" />
      <video ref={video} className="stream-video" muted playsInline preload="none" disablePictureInPicture tabIndex={-1} />
    </div>
  );
}
