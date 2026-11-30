import type { Metadata } from "next";
import { Suspense } from "react";
import { NavProgress } from "@/components/nav-progress";
import "@fontsource-variable/inter-tight/index.css";
import "@fontsource-variable/jetbrains-mono/index.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./globals.css";
import { Footer } from "@/components/footer";
import { Cursor } from "@/components/fx/cursor";
import { Nav } from "@/components/nav";
import { ScrollStream } from "@/components/fx/scroll-stream";
import { Interactions } from "@/components/fx/interactions";
import { SITE_URL } from "@/lib/site";

const DESCRIPTION = "A registry that gives a deployed QIE smart contract a verifiable name and owner.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Roski — verifiable names for QIE contracts", template: "%s · Roski" },
  description: DESCRIPTION,
  openGraph: { type: "website", url: "/", siteName: "Roski", title: "Roski — verifiable names for QIE contracts", description: DESCRIPTION },
  twitter: { card: "summary_large_image", title: "Roski — verifiable names for QIE contracts", description: DESCRIPTION },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        {/* Theme before first paint: the stored choice, else dark (the site is designed dark-first). No flash of the wrong theme. */}
        <script dangerouslySetInnerHTML={{ __html: `try{var t=localStorage.getItem("roski-theme");if(t!=="light"&&t!=="dark")t="dark";document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme="dark"}` }} />
      </head>
      <body className="min-h-dvh">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:bg-accent focus:px-4 focus:py-2 focus:text-accent-ink">
          Skip to content
        </a>
        <Suspense fallback={null}><NavProgress /></Suspense>
        <ScrollStream />
        <Nav />
        <main id="main" className="mx-auto w-full max-w-7xl px-4 pb-24 sm:px-6 lg:px-10">{children}</main>
        <Footer />
        <Interactions />
        <Cursor />
      </body>
    </html>
  );
}
