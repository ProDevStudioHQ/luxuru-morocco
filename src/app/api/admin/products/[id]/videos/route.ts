import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { getCurrentUser, isStaff } from "@/lib/auth/session";
import { MAX_VIDEO_BYTES, storeVideo } from "@/lib/services/storage";
import { rateLimit } from "@/lib/security/rate-limit";
import { audit } from "@/lib/admin/form";

/**
 * Staff-only video upload (MP4/WebM, ≤ 100 MB). A route handler rather than a Server Action so the
 * global Server Action body limit can stay small. Same-origin check stands in for the built-in
 * Server Action CSRF protection.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const back = (kind: "ok" | "err", msg: string) =>
    NextResponse.redirect(new URL(`/admin/products/${encodeURIComponent(id)}?${kind}=${encodeURIComponent(msg)}#videos`, req.url), 303);

  const origin = req.headers.get("origin");
  const allowed = new Set([req.headers.get("x-forwarded-host"), req.headers.get("host"), new URL(env.siteUrl).host].filter(Boolean));
  if (!origin || !allowed.has(new URL(origin).host)) return new NextResponse("Forbidden", { status: 403 });

  const user = await getCurrentUser();
  if (!user || !isStaff(user)) return NextResponse.redirect(new URL("/admin/login", req.url), 303);
  if (!rateLimit(`video-upload:${user.id}`, 20, 60 * 60 * 1000).ok) return back("err", "Too many uploads — try again later.");

  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > MAX_VIDEO_BYTES + 1024 * 1024) return back("err", "Video exceeds 100 MB. Host it on YouTube/Vimeo or a CDN and add the link instead.");

  const product = await db.product.findUnique({ where: { id }, select: { id: true } });
  if (!product) return new NextResponse("Not found", { status: 404 });

  try {
    const fd = await req.formData();
    const file = fd.get("file");
    if (!(file instanceof File) || file.size === 0) return back("err", "Choose a video file.");
    const title = String(fd.get("title") ?? "").trim().slice(0, 200);
    const stored = await storeVideo(Buffer.from(await file.arrayBuffer()));
    const max = await db.productVideo.aggregate({ where: { productId: id }, _max: { sortOrder: true } });
    await db.productVideo.create({ data: { productId: id, url: stored.url, storageKey: stored.key, title, sortOrder: (max._max.sortOrder ?? -1) + 1 } });
    await audit(user.id, "upload", "ProductVideo", id, { bytes: file.size });
    revalidatePath("/", "layout");
    return back("ok", "Video uploaded");
  } catch (e) {
    console.error("[admin] video upload", e);
    return back("err", e instanceof Error ? e.message : "Upload failed");
  }
}
