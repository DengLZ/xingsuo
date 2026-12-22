/**
 * Route `<random>-demo.<base-domain>` requests on "/" to the public demo site handler,
 * while the platform host continues to serve the studio app normally.
 * Next.js 16 calls this file "proxy" (formerly middleware).
 */
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

function normalizeHost(raw: string): string {
  return raw.trim().toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
}

export function proxy(request: NextRequest) {
  const hostHeader = request.headers.get("x-forwarded-host") || request.headers.get("host") || request.nextUrl.host;
  const host = normalizeHost(hostHeader.split(",")[0] || "");
  const base = (process.env.MORPH_PUBLIC_BASE_DOMAIN || "ihaveagoodidea.vip").trim().toLowerCase();
  const suffix = `.${base}`;
  if (host.endsWith(suffix)) {
    const label = host.slice(0, -suffix.length);
    if (label.endsWith("-demo") && request.nextUrl.pathname === "/") {
      // Behind Caddy the public request is HTTPS while Next itself listens on plain HTTP
      // inside the host. Prefer an explicit internal origin so the rewrite never tries
      // to speak TLS to its own HTTP listener. Without the env (local/dev) the clone works.
      const internalOrigin = process.env.MORPH_INTERNAL_ORIGIN;
      if (internalOrigin) {
        const dest = new URL("/api/public-site", internalOrigin);
        dest.searchParams.set("host", host);
        return NextResponse.rewrite(dest);
      }
      const url = request.nextUrl.clone();
      url.pathname = "/api/public-site";
      url.searchParams.set("host", host);
      return NextResponse.rewrite(url);
    }
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/"],
};
