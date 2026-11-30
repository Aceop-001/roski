import { API_URL } from "@/lib/api";

export const dynamic = "force-dynamic";

/**
 * /badge/<address>.svg on this site: the API's badge, fetched server-side with the internal token (D-020) so embeds
 * can use the site's domain. 200 for any valid address, claimed or not; 400 for anything else.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const m = /^(0x[0-9a-fA-F]{40})(\.svg)?$/.exec(file);
  if (!m) return new Response("expected /badge/<address>.svg", { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  const token = process.env["ROSKI_INTERNAL_TOKEN"];
  try {
    const r = await fetch(`${API_URL}/badge/${m[1]!.toLowerCase()}.svg`, { cache: "no-store", signal: AbortSignal.timeout(8000),
      headers: token ? { "x-roski-internal": token } : {} });
    if (!r.ok) return new Response(`badge unavailable (API ${r.status})`, { status: 502, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    return new Response(await r.text(), { status: 200, headers: {
      "Content-Type": "image/svg+xml; charset=utf-8", "Cache-Control": "public, max-age=60, s-maxage=300",
      "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
    } });
  } catch {
    return new Response("badge unavailable (API unreachable)", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}
