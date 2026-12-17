import { NextResponse, type NextRequest } from "next/server";
import { hasSession } from "@/server/editor/auth";

/**
 * Early gate for the editor (Next 16 `proxy`, formerly middleware): editor pages go to the login page,
 * editor API calls get 401. Not the only check: every /api/editor handler verifies the session itself.
 */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === "/editor/login" || pathname === "/api/editor/login") return NextResponse.next();
  if (hasSession(req)) return NextResponse.next();
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.redirect(new URL("/editor/login", req.url));
}

export const config = { matcher: ["/editor/:path*", "/api/editor/:path*"] };
