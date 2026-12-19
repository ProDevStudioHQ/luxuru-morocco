import { describe, expect, it } from "vitest";
import { plainName } from "@/lib/brand";

describe("plainName", () => {
  it("turns small-capital look-alikes into ordinary letters", () => {
    expect(plainName("ᴘʀᴇsᴛɪɢᴇ ᴍᴀᴊᴇsᴛɪᴄ ᴅᴇsɪɢɴ")).toBe("Prestige Majestic Design");
  });
  it("leaves normal names alone", () => {
    expect(plainName("LUXURY MOROCCAN")).toBe("LUXURY MOROCCAN");
    expect(plainName("Maison d'Été")).toBe("Maison d'Été");
    expect(plainName("دار الفخامة")).toBe("دار الفخامة");
  });
});
