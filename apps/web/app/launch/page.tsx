import type { Metadata } from "next";
import Link from "next/link";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Launch film",
  description: "The 34-second Roski launch film: every QIE contract deserves a name you can verify.",
  openGraph: { images: [`${SITE_URL}/launch/poster.jpg`] },
};

/** The launch film, served from the site itself (public/launch). Static page; the browser streams the file. */
export default function Launch() {
  return (
    <div className="pt-10 sm:pt-14">
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <h1 className="display text-[clamp(40px,6vw,72px)]">Roski launch <span className="serif-i">film</span></h1>
        <p className="text-sm text-muted">34 seconds · 1080p · sound on</p>
      </header>
      <div className="mt-8 overflow-hidden rounded-card border border-line bg-black shadow-[0_30px_80px_-40px_rgb(var(--stamp-rgb)/0.45)]">
        <video src="/launch/roski-launch.mp4" poster="/launch/poster.jpg" controls playsInline preload="metadata"
               className="block aspect-video h-auto w-full bg-black" aria-label="Roski launch film, 34 seconds" />
      </div>
      <div className="mt-5 flex flex-wrap justify-between gap-x-8 gap-y-2 text-[15px] text-muted">
        <span>Every QIE contract deserves a name you can verify.</span>
        <Link href="/check" className="text-text underline underline-offset-4">Check a contract →</Link>
      </div>
    </div>
  );
}
