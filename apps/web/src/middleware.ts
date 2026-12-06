import { NextResponse, type NextRequest } from "next/server";

// Shop storefront subdomains resolve to /shop/<slug> so each seller has their
// own branded address while reusing the existing shop/[slug] renderer.
//
// Two subdomain patterns are supported (both point to the same web service):
//   <slug>.apnacee.rudicooli.com  — original pattern (SSL needs ACM — dev-only via tunnel)
//   <slug>.rudicooli.com          — works with Cloudflare Universal cert (*.rudicooli.com)
//
// Labels that are NOT shops are left untouched so the normal app/path routing
// handles them (apex hostname, reserved labels, etc.).

const APNACEE_ROOT = "apnacee.rudicooli.com";
const RUDICOOLI_ROOT = "rudicooli.com";

// Labels that must never be treated as shop slugs
const RESERVED = new Set([
  "www", "api", "admin", "seller", "app", "apnacee",
  "immich", "vault", "cloud", "home", "xlienlabs",
  "astrology", "vpn", "mail", "",
]);

function extractSlug(host: string): string | null {
  // Pattern 1: <slug>.apnacee.rudicooli.com
  if (host.endsWith(`.${APNACEE_ROOT}`)) {
    const label = host.slice(0, host.length - APNACEE_ROOT.length - 1);
    if (label && !label.includes(".") && !RESERVED.has(label)) return label;
  }
  // Pattern 2: <slug>.rudicooli.com  (single label — Universal cert covers this)
  else if (host.endsWith(`.${RUDICOOLI_ROOT}`)) {
    const label = host.slice(0, host.length - RUDICOOLI_ROOT.length - 1);
    // Must be a single label (no dots = not apnacee.rudicooli.com etc.)
    if (label && !label.includes(".") && !RESERVED.has(label)) return label;
  }
  return null;
}

export function middleware(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0]!.toLowerCase();
  const slug = extractSlug(host);

  if (slug) {
    const url = req.nextUrl.clone();
    // Don't double-rewrite asset/data requests or an already-/shop path.
    if (
      !url.pathname.startsWith("/shop/") &&
      !url.pathname.startsWith("/_next") &&
      !url.pathname.startsWith("/api")
    ) {
      url.pathname = `/shop/${slug}${url.pathname === "/" ? "" : url.pathname}`;
      return NextResponse.rewrite(url);
    }
  }
  return NextResponse.next();
}

export const config = {
  // Run on everything except Next internals and static files.
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
