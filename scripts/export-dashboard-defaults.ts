/**
 * Writes the website's built-in texts and homepage / footer / about defaults to the dashboard repo, so its forms
 * start from what the site really shows. Run after changing dictionaries or DEFAULT_SETTINGS:
 *   npm run export:dashboard            (expects ../luxury-dashboard next to this folder)
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import en from "../src/lib/i18n/dictionaries/en";
import fr from "../src/lib/i18n/dictionaries/fr";
import ar from "../src/lib/i18n/dictionaries/ar";
import { flattenDictionary } from "../src/lib/i18n";
import { DEFAULT_SETTINGS } from "../src/lib/services/settings";

const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
  const p = path.join(dir, f);
  return statSync(p).isDirectory() ? (f === "dictionaries" || f === "admin" ? [] : files(p)) : /\.tsx?$/.test(p) ? [p] : [];
});
const source = files("src").map((f) => readFileSync(f, "utf8")).join("\n");
/** Texts no page uses are left out. Numbered / typed keys are built at runtime (faq1Q, type_OFFICE…). */
const used = (key: string) => {
  const last = key.split(".").pop()!;
  return /\d|_/.test(last) || key.startsWith("nav.rooms.") || key.startsWith("status.") || /^account\.(quoteStatus|quoteType)/.test(key) || new RegExp(`[."'\`]${last}\\b`).test(source);
};
const [e, f, a] = [flattenDictionary(en), flattenDictionary(fr), flattenDictionary(ar)];
const texts = Object.fromEntries(Object.keys(e).filter(used).map((k) => [k, { en: e[k], fr: f[k] ?? "", ar: a[k] ?? "" }]));
const { homepage, about, footer } = DEFAULT_SETTINGS;
const out = path.resolve("../luxury-dashboard/src/data/website-defaults.json");
writeFileSync(out, JSON.stringify({ homepage, about, footer, texts }, null, 1) + "\n");
console.log(`${Object.keys(texts).length} texts → ${out}`);
