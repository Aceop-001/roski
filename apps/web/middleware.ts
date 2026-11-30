import { NextResponse, type NextRequest } from "next/server";

/**
 * Address pages answer a malformed address with a real 404. The root loading screen (app/loading.tsx) makes pages
 * stream, and a streamed page has already sent "200 OK" before its code can call notFound(); this check runs first.
 * The page still renders its own "That isn't a valid address" message.
 */
const ADDRESS_PAGE = /^\/(p|check|claim|builder)\/([^/]+)\/?$/;

export function middleware(req: NextRequest) {
  const m = ADDRESS_PAGE.exec(req.nextUrl.pathname);
  if (m && !/^0x[0-9a-fA-F]{40}$/.test(decodeURIComponent(m[2]!))) return NextResponse.rewrite(req.nextUrl, { status: 404 });
  return NextResponse.next();
}

export const config = { matcher: ["/p/:path*", "/check/:path*", "/claim/:path*", "/builder/:path*"] };
