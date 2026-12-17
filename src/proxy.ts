import { NextResponse, type NextRequest } from "next/server";

const LOCALES = ["en", "fr", "ar"];
const DEFAULT = "en";
export const LOCALE_COOKIE = "lm_locale";

function preferred(req: NextRequest): string {
  const c = req.cookies.get(LOCALE_COOKIE)?.value;
  if (c && LOCALES.includes(c)) return c;
  const header = req.headers.get("accept-language") ?? "";
  for (const part of header.split(",")) {
    const tag = part.split(";")[0].trim().slice(0, 2).toLowerCase();
    if (LOCALES.includes(tag)) return tag;
  }
  return DEFAULT;
}

/** Locale routing: every storefront URL is prefixed (/en, /fr, /ar). Admin & API are not. */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const first = pathname.split("/")[1];
  if (LOCALES.includes(first)) {
    const res = NextResponse.next();
    if (req.cookies.get(LOCALE_COOKIE)?.value !== first) res.cookies.set(LOCALE_COOKIE, first, { path: "/", maxAge: 365 * 86400, sameSite: "lax" });
    return res;
  }
  const url = req.nextUrl.clone();
  url.pathname = `/${preferred(req)}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!api|admin|_next|uploads|demo|favicon.ico|icon|apple-icon|robots.txt|sitemap.xml|manifest.webmanifest|.*\\.[\\w]+$).*)"],
};
