import type { MetadataRoute } from "next";
import { ROSKI_CONTRACTS } from "@/lib/contracts";
import { SITE_URL } from "@/lib/site";
import { LEARN } from "@/lib/learn";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...["/", "/atlas", "/explore", "/directory", "/leaderboard", "/learn", "/docs", "/docs/architecture", "/docs/security", "/docs/legal", "/status"].map((p) => ({ url: `${SITE_URL}${p === "/" ? "" : p}` })),
    ...LEARN.map((p) => ({ url: `${SITE_URL}/learn/${p.slug}` })),
    ...ROSKI_CONTRACTS.map((c) => ({ url: `${SITE_URL}/check/${c.address}` })),
  ];
}
