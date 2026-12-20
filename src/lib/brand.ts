/** "Small capital" look-alike letters that people paste from fancy-text tools. Web fonts don't have them. */
const SMALL_CAPS: Record<string, string> = {
  "ᴀ": "a", "ʙ": "b", "ᴄ": "c", "ᴅ": "d", "ᴇ": "e", "ꜰ": "f", "ғ": "f", "ɢ": "g", "ʜ": "h", "ɪ": "i", "ᴊ": "j", "ᴋ": "k", "ʟ": "l",
  "ᴍ": "m", "ɴ": "n", "ᴏ": "o", "ᴘ": "p", "ǫ": "q", "ʀ": "r", "ꜱ": "s", "ᴛ": "t", "ᴜ": "u", "ᴠ": "v", "ᴡ": "w", "ʏ": "y", "ᴢ": "z",
};

/** Round logo shipped with the site; a logo uploaded in the dashboard replaces it. */
export const DEFAULT_LOGO = "/brand/logo.png";
export const logoOf = (url: string | null | undefined) => url || DEFAULT_LOGO;

export const titleCase = (s: string) => s.toLowerCase().replace(/(^|\s)(\p{L})/gu, (_, sp: string, c: string) => sp + c.toUpperCase());

/**
 * Store name in ordinary letters, so that fonts, Google and screen readers can read it.
 * Names typed normally are returned unchanged.
 */
export function plainName(name: string): string {
  const s = name.normalize("NFKC").trim();
  const mapped = Array.from(s, (c) => SMALL_CAPS[c] ?? c).join("");
  return mapped === s ? s : titleCase(mapped);
}
