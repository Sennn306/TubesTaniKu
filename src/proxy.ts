import { NextRequest, NextResponse } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

export async function proxy(request: NextRequest) {
  // Hanya memeriksa keberadaan cookie, BUKAN keabsahan sesi.
  // Pengamanan sebenarnya ada di DAL, Server Action, dan Route Handler.
  if (!getSessionCookie(request)) {
    return NextResponse.redirect(new URL("/masuk", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dasbor/:path*", "/admin/:path*"],
};
