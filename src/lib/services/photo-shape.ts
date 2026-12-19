import { open } from "node:fs/promises";
import path from "node:path";
import { db } from "@/lib/db";
import { clampRatio, displaySize, middleRatio } from "@/lib/photo-size";
import { localUploadRoot } from "./storage";

const known = new Map<string, number>();

/** Width ÷ height of a photo stored on this server, or null (remote file, drawing, missing). */
export async function photoRatio(url: string): Promise<number | null> {
  const hit = known.get(url);
  if (hit) return hit;
  const uploads = url.startsWith("/uploads/");
  if (!uploads && !url.startsWith("/images/")) return null;
  const root = uploads ? localUploadRoot() : path.join(/* turbopackIgnore: true */ process.cwd(), "public", "images");
  const file = path.resolve(/* turbopackIgnore: true */ root, url.slice(uploads ? 9 : 8));
  if (!file.startsWith(root + path.sep)) return null;
  try {
    const f = await open(/* turbopackIgnore: true */ file);
    try {
      const { buffer, bytesRead } = await f.read(Buffer.alloc(256 * 1024), 0, 256 * 1024, 0);
      const s = displaySize(buffer.subarray(0, bytesRead));
      if (!s?.width || !s.height) return null;
      if (known.size > 5000) known.clear();
      known.set(url, s.width / s.height);
      return s.width / s.height;
    } finally { await f.close(); }
  } catch { return null; }
}

const DEFAULT_CARD = 0.8;
let card: { at: number; ratio: Promise<number> } | null = null;

/** One shape for every product card, so rows stay straight: the usual shape of the shop's main photos. */
export function cardRatio(): Promise<number> {
  if (!card || Date.now() - card.at > 60_000) card = { at: Date.now(), ratio: measure().catch(() => DEFAULT_CARD) };
  return card.ratio;
}

async function measure(): Promise<number> {
  const rows = await db.product.findMany({
    where: { status: "PUBLISHED" }, orderBy: { createdAt: "desc" }, take: 80,
    select: { images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true, width: true, height: true } } },
  });
  const ratios = await Promise.all(rows.flatMap((r) => r.images).map(async (i) => (await photoRatio(i.url)) ?? (i.width && i.height ? i.width / i.height : null)));
  return clampRatio(middleRatio(ratios) ?? DEFAULT_CARD);
}
