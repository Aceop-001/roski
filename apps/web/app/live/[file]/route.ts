import { api } from "@/lib/api";
import { LIVE_DIAGRAMS, type LiveData } from "@/lib/live-diagrams";

export const dynamic = "force-dynamic";

/**
 * /live/<diagram>.svg — an architecture diagram as an animated SVG, drawn from the live API on each request (cached
 * 60 s at the edge). Made for places that only show images, like the GitHub README.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const name = file.replace(/\.svg$/, "") as keyof typeof LIVE_DIAGRAMS;
  const draw = LIVE_DIAGRAMS[name];
  if (!file.endsWith(".svg") || !draw) return new Response("not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  const [st, sum, endorsed] = await Promise.all([api.stats(), api.summary(), api.directory("filter=endorsed&limit=100")]);
  const s = st.ok ? st.data : null;
  const data: LiveData = {
    head: s?.head_block ?? null, indexed: s?.indexed_through ?? null, lag: s?.lag_blocks ?? null, contracts: s?.contracts_total ?? null,
    passports: s?.contracts_with_passport ?? null, gaps: s?.gaps ?? null, reorgs: s?.reorgs_24h ?? null,
    endorsements: sum.ok ? sum.data.endorsements_total : null, endorsers: sum.ok ? sum.data.endorsers_distinct : null,
    weighted: endorsed.ok ? endorsed.data.reduce((t, r) => t + r.endorsements_weighted, 0) : null,
  };
  return new Response(draw(data), { headers: {
    "Content-Type": "image/svg+xml; charset=utf-8",
    "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=300",
    "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
  } });
}
