import { describe, expect, it } from "vitest";
import { clampRatio, displaySize, middleRatio } from "@/lib/photo-size";

const sof = (w: number, h: number) => { const b = Buffer.alloc(19); b.writeUInt16BE(0xffc0, 0); b.writeUInt16BE(17, 2); b[4] = 8; b.writeUInt16BE(h, 5); b.writeUInt16BE(w, 7); return b; };
const exif = (o: number) => {
  const t = Buffer.alloc(26); t.write("II", 0, "ascii"); t.writeUInt16LE(42, 2); t.writeUInt32LE(8, 4); t.writeUInt16LE(1, 8);
  t.writeUInt16LE(0x0112, 10); t.writeUInt16LE(3, 12); t.writeUInt32LE(1, 14); t.writeUInt16LE(o, 18);
  const head = Buffer.from([0xff, 0xe1, 0, 8 + t.length]);
  return Buffer.concat([head, Buffer.from("Exif\0\0"), t]);
};
const soi = Buffer.from([0xff, 0xd8]);

describe("photo size", () => {
  it("reads a JPEG", () => expect(displaySize(Buffer.concat([soi, sof(1600, 900)]))).toEqual({ width: 1600, height: 900 }));
  it("turns phone photos", () => {
    expect(displaySize(Buffer.concat([soi, exif(6), sof(4032, 3024)]))).toEqual({ width: 3024, height: 4032 });
    expect(displaySize(Buffer.concat([soi, exif(1), sof(4032, 3024)]))).toEqual({ width: 4032, height: 3024 });
  });
  it("ignores other files", () => { expect(displaySize(Buffer.from("<svg></svg>"))).toBeNull(); expect(displaySize(Buffer.alloc(0))).toBeNull(); });
  it("picks the usual shape", () => { expect(middleRatio([null, 1.78, 0.8, 1.78])).toBe(1.78); expect(middleRatio([null])).toBeNull(); expect(clampRatio(3)).toBe(1.8); });
});
