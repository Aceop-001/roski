/** Public origin for absolute URLs (Open Graph, sitemap). Override per deployment with NEXT_PUBLIC_SITE_URL. */
export const SITE_URL = (process.env["NEXT_PUBLIC_SITE_URL"] ?? "https://roski.vercel.app").replace(/\/$/, "");
