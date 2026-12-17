import { NextResponse, type NextRequest } from "next/server";
import { isLocale } from "@/lib/i18n/config";
import { listProducts } from "@/lib/services/catalog";

/**
 * Public, read-only product page for the homepage rows ("load more" as the visitor presses next).
 * GET /api/catalog/products?category=living-room&page=2&locale=en → { items, page, pages }
 * Only published products are returned (listProducts applies the storefront filters); prices are base minor units,
 * formatted in the visitor's display currency on the client exactly like server-rendered cards.
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const locale = sp.get("locale") ?? "en";
  const category = sp.get("category") ?? undefined;
  const page = Math.min(500, Math.max(1, Number(sp.get("page")) || 1));
  if (!isLocale(locale) || (category && !/^[a-z0-9-]{1,80}$/.test(category))) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  const r = await listProducts({ categorySlug: category, sort: "featured", page, pageSize: 8 }, locale);
  return NextResponse.json({ items: r.items, page: r.page, pages: r.pages }, { headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } });
}
