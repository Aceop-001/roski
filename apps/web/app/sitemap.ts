import type { MetadataRoute } from "next";
import { ROSKI_CONTRACTS } from "@/lib/contracts";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...["/", "/explore", "/docs", "/status"].map((p) => ({ url: `${SITE_URL}${p === "/" ? "" : p}` })),
    ...ROSKI_CONTRACTS.map((c) => ({ url: `${SITE_URL}/check/${c.address}` })),
  ];
}
