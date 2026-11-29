import type { Metadata } from "next";
import "@fontsource/instrument-serif/400.css";
import "@fontsource-variable/inter-tight/index.css";
import "@fontsource-variable/jetbrains-mono/index.css";
import "./globals.css";
import { Nav } from "@/components/nav";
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
    <html lang="en">
      <body className="min-h-dvh">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:bg-accent focus:px-3 focus:py-2 focus:text-bg">
          Skip to content
        </a>
        <Nav />
        <main id="main" className="mx-auto w-full max-w-6xl px-4 pb-24 sm:px-6">{children}</main>
      </body>
    </html>
  );
}
