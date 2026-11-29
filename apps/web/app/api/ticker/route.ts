import { NextResponse } from "next/server";
import { api } from "@/lib/api";

export const dynamic = "force-dynamic";

/** Live block ticker for the browser: a server-side read of /stats (internal token), never a cross-origin call. */
export async function GET() {
  const s = await api.stats();
  const body = s.ok ? { indexed_block: s.meta.indexed_block, head_block: s.data.head_block, lag_blocks: s.data.lag_blocks } : { indexed_block: null, head_block: null, lag_blocks: null };
  return NextResponse.json(body, { headers: { "Cache-Control": "public, s-maxage=3, stale-while-revalidate=10" } });
}
