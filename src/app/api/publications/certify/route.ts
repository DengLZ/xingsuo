import { NextRequest, NextResponse } from "next/server";
import { getPlatformHost, getPublicationByHost, normalizeHost } from "@/lib/publication";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Caddy on-demand TLS "ask" endpoint. Caddy sends ?domain=<host> before issuing a
 * certificate for a demo subdomain. Only active publications (and the platform host)
 * are authorized, so random internet domains cannot trigger certificate issuance.
 */
export async function GET(req: NextRequest) {
  const domain = normalizeHost(req.nextUrl.searchParams.get("domain") || "");
  if (!domain) return new NextResponse("missing domain", { status: 400 });
  if (domain === getPlatformHost()) return new NextResponse("ok", { status: 200, headers: { "Cache-Control": "no-store" } });
  const pub = getPublicationByHost(domain);
  if (pub?.status === "active") return new NextResponse("ok", { status: 200, headers: { "Cache-Control": "no-store" } });
  return new NextResponse("not published", { status: 403, headers: { "Cache-Control": "no-store" } });
}
