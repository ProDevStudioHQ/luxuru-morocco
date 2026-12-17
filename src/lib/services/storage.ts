import { createHash, createHmac } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "@/lib/env";
import { randomToken } from "@/lib/security/tokens";

/**
 * Image and video storage. Drivers:
 *  - "local": writes to LOCAL_UPLOAD_DIR (default public/uploads), served at /uploads/… (single server; in Docker use a
 *             persistent volume, shared with the dashboard app).
 *  - "s3": any S3-compatible bucket (AWS S3, Cloudflare R2, Backblaze, MinIO) served via CDN
 *          at STORAGE_PUBLIC_URL. Requests are signed with AWS Signature V4.
 * Files are never stored in the database; only their URL and key.
 */
/** Absolute folder used by the "local" driver. */
export function localUploadRoot(): string {
  return path.resolve(/* turbopackIgnore: true */ process.cwd(), env.storage.localDir);
}

export const ALLOWED_IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif" };
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

/** Validates by magic bytes, not by the client-declared type. */
export function sniffImage(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  if (buf.subarray(4, 12).toString("ascii").startsWith("ftypavi")) return "image/avif";
  return null;
}

/** Reads width/height from PNG/JPEG headers (used for layout-shift-free rendering). */
export function imageSize(buf: Buffer, type: string): { width: number; height: number } | null {
  try {
    if (type === "image/png") return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    if (type === "image/jpeg") {
      let i = 2;
      while (i < buf.length) {
        if (buf[i] !== 0xff) return null;
        const marker = buf[i + 1];
        const len = buf.readUInt16BE(i + 2);
        if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
        i += 2 + len;
      }
    }
    if (type === "image/webp" && buf.subarray(12, 16).toString("ascii") === "VP8X") return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
  } catch {}
  return null;
}

export async function storeImage(file: File, folder = "products"): Promise<{ url: string; key: string; width: number | null; height: number | null }> {
  if (file.size > MAX_IMAGE_BYTES) throw new Error("Image exceeds 10 MB");
  const buf = Buffer.from(await file.arrayBuffer());
  const type = sniffImage(buf);
  if (!type) throw new Error("Unsupported image format (JPEG, PNG, WebP or AVIF only)");
  const key = `${folder}/${new Date().toISOString().slice(0, 7)}/${randomToken(12)}.${ALLOWED_IMAGE_TYPES[type]}`;
  const dims = imageSize(buf, type);
  if (env.storage.driver === "s3") {
    await s3Put(key, buf, type);
    return { url: `${env.storage.publicUrl!.replace(/\/$/, "")}/${key}`, key, width: dims?.width ?? null, height: dims?.height ?? null };
  }
  const dest = path.join(/* turbopackIgnore: true */ localUploadRoot(), key);
  await mkdir(path.dirname(dest), { recursive: true });
  await writeFile(dest, buf);
  return { url: `/uploads/${key}`, key, width: dims?.width ?? null, height: dims?.height ?? null };
}

export const ALLOWED_VIDEO_TYPES: Record<string, string> = { "video/mp4": "mp4", "video/webm": "webm" };
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024;

/** MP4 (ISO-BMFF "ftyp" box with a video brand) or WebM (EBML header), by magic bytes. */
export function sniffVideo(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  if (buf.subarray(4, 8).toString("ascii") === "ftyp") {
    const brand = buf.subarray(8, 12).toString("ascii");
    return /^(isom|iso[2-9]|mp41|mp42|avc1|M4V |dash|mmp4|f4v )$/.test(brand) ? "video/mp4" : null;
  }
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return "video/webm";
  return null;
}

export async function storeVideo(buf: Buffer, folder = "videos"): Promise<{ url: string; key: string }> {
  if (buf.length > MAX_VIDEO_BYTES) throw new Error("Video exceeds 100 MB");
  const type = sniffVideo(buf);
  if (!type) throw new Error("Unsupported video format (MP4 or WebM only)");
  const key = `${folder}/${new Date().toISOString().slice(0, 7)}/${randomToken(12)}.${ALLOWED_VIDEO_TYPES[type]}`;
  if (env.storage.driver === "s3") {
    await s3Put(key, buf, type);
    return { url: `${env.storage.publicUrl!.replace(/\/$/, "")}/${key}`, key };
  }
  const dest = path.join(/* turbopackIgnore: true */ localUploadRoot(), key);
  await mkdir(path.dirname(dest), { recursive: true });
  await writeFile(dest, buf);
  return { url: `/uploads/${key}`, key };
}

export async function deleteStoredImage(key: string | null | undefined) {
  if (!key || key.includes("..")) return;
  try {
    if (env.storage.driver === "s3") await s3Request("DELETE", key);
    else await unlink(path.join(/* turbopackIgnore: true */ localUploadRoot(), key));
  } catch (e) {
    console.warn("[storage] delete failed", key, e);
  }
}

// ───── Minimal AWS SigV4 for PutObject/DeleteObject (path-style) ─────
const h = (d: Buffer | string) => createHash("sha256").update(d).digest("hex");
const hm = (k: Buffer | string, d: string) => createHmac("sha256", k).update(d).digest();

async function s3Request(method: "PUT" | "DELETE", key: string, body?: Buffer, contentType?: string) {
  const { endpoint, region, bucket, accessKey, secretKey } = env.storage;
  if (!endpoint || !bucket || !accessKey || !secretKey) throw new Error("S3 storage is not configured");
  const url = new URL(`${endpoint.replace(/\/$/, "")}/${bucket}/${key.split("/").map(encodeURIComponent).join("/")}`);
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const date = amzDate.slice(0, 8);
  const payloadHash = h(body ?? "");
  const headers: Record<string, string> = { host: url.host, "x-amz-content-sha256": payloadHash, "x-amz-date": amzDate, ...(contentType ? { "content-type": contentType } : {}) };
  const signed = Object.keys(headers).sort();
  const canonical = [method, url.pathname, "", ...signed.map((k) => `${k}:${headers[k]}`), "", signed.join(";"), payloadHash].join("\n");
  const scope = `${date}/${region}/s3/aws4_request`;
  const toSign = ["AWS4-HMAC-SHA256", amzDate, scope, h(canonical)].join("\n");
  const kSigning = hm(hm(hm(hm(`AWS4${secretKey}`, date), region), "s3"), "aws4_request");
  const signature = createHmac("sha256", kSigning).update(toSign).digest("hex");
  const auth = `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signed.join(";")}, Signature=${signature}`;
  const res = await fetch(url, { method, headers: { ...headers, Authorization: auth }, body: body ? new Uint8Array(body) : undefined });
  if (!res.ok && !(method === "DELETE" && res.status === 404)) throw new Error(`S3 ${method} ${res.status}: ${(await res.text()).slice(0, 200)}`);
}
const s3Put = (key: string, body: Buffer, type: string) => s3Request("PUT", key, body, type);
