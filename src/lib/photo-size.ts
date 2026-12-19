/** Width/height as displayed, read from the first bytes of a photo (JPEG incl. phone rotation, PNG, WebP). */
export function displaySize(b: Buffer): { width: number; height: number } | null {
  try {
    if (b.readUInt32BE(0) === 0x89504e47) return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
    if (b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") {
      const kind = b.toString("ascii", 12, 16);
      if (kind === "VP8X") return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
      if (kind === "VP8 ") return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
      if (kind === "VP8L") { const v = b.readUInt32LE(21); return { width: 1 + (v & 0x3fff), height: 1 + ((v >>> 14) & 0x3fff) }; }
      return null;
    }
    if (b.readUInt16BE(0) !== 0xffd8) return null;
    let turned = false;
    for (let i = 2; i + 9 < b.length; ) {
      if (b[i] !== 0xff) return null;
      const marker = b[i + 1];
      const len = b.readUInt16BE(i + 2);
      if (marker === 0xe1 && b.toString("ascii", i + 4, i + 8) === "Exif") turned = exifOrientation(b, i + 10) >= 5;
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        const h = b.readUInt16BE(i + 5), w = b.readUInt16BE(i + 7);
        return turned ? { width: h, height: w } : { width: w, height: h };
      }
      i += 2 + len;
    }
  } catch { /* truncated or damaged file */ }
  return null;
}

/** EXIF tag 0x0112: 5–8 mean the photo is shown turned a quarter. */
function exifOrientation(b: Buffer, tiff: number): number {
  const le = b.toString("ascii", tiff, tiff + 2) === "II";
  const u16 = (o: number) => (le ? b.readUInt16LE(o) : b.readUInt16BE(o));
  const ifd = tiff + (le ? b.readUInt32LE(tiff + 4) : b.readUInt32BE(tiff + 4));
  for (let k = 0, n = u16(ifd); k < n; k++) if (u16(ifd + 2 + k * 12) === 0x0112) return u16(ifd + 2 + k * 12 + 8);
  return 1;
}

export const clampRatio = (r: number, min = 0.75, max = 1.8) => Math.round(Math.min(max, Math.max(min, r)) * 1000) / 1000;

/** The middle value: when most photos share a shape, it is exactly that shape. */
export function middleRatio(ratios: (number | null)[]): number | null {
  const s = ratios.filter((r): r is number => !!r && Number.isFinite(r)).sort((a, b) => a - b);
  return s.length ? s[Math.floor((s.length - 1) / 2)] : null;
}
