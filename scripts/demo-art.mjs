// Generates the clearly labelled DEMO artwork in public/demo (geometric illustrations, not photographs).
// Replace these with real photography before launch. Run: node scripts/demo-art.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const OUT = join(process.cwd(), "public", "demo");
mkdirSync(join(OUT, "products"), { recursive: true });

const C = { ivory: "#F8F5EF", sand: "#E8DDCE", sandDeep: "#D9C9B2", terracotta: "#A65D42", forest: "#263D32", charcoal: "#242321", gold: "#B49A69", white: "#FFFFFF", teal: "#2F5D62", cobalt: "#2B4C7E" };

const label = (w, h) =>
  `<g font-family="Montserrat, Arial, sans-serif" font-size="${Math.round(w / 60)}" letter-spacing="2"><rect x="${w - w / 4.2}" y="${h - h / 14}" width="${w / 4.6}" height="${h / 22}" fill="${C.charcoal}" opacity=".55"/><text x="${w - w / 8.8}" y="${h - h / 14 + h / 34}" text-anchor="middle" fill="${C.ivory}">DEMO IMAGE</text></g>`;

// 8-point star (khatam): two overlapping squares
const star = (cx, cy, r, fill, rot = 0) => {
  const sq = (a) => [0, 1, 2, 3].map((i) => { const t = a + (i * Math.PI) / 2; return `${(cx + r * Math.cos(t)).toFixed(1)},${(cy + r * Math.sin(t)).toFixed(1)}`; }).join(" ");
  return `<polygon points="${sq(rot + Math.PI / 4)}" fill="${fill}"/><polygon points="${sq(rot)}" fill="${fill}"/>`;
};

function zelligePattern(id, size, colors) {
  const [a, b, c, bg] = colors;
  return `<pattern id="${id}" width="${size}" height="${size}" patternUnits="userSpaceOnUse">
    <rect width="${size}" height="${size}" fill="${bg}"/>
    ${star(size / 2, size / 2, size * 0.36, a)}${star(size / 2, size / 2, size * 0.2, b)}
    ${star(0, 0, size * 0.2, c)}${star(size, 0, size * 0.2, c)}${star(0, size, size * 0.2, c)}${star(size, size, size * 0.2, c)}
    <circle cx="${size / 2}" cy="${size / 2}" r="${size * 0.06}" fill="${bg}"/>
  </pattern>`;
}

const svg = (w, h, defs, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img"><title>Demo illustration — replace with photography</title><defs>${defs}</defs>${body}${label(w, h)}</svg>`;

// Moroccan arch path
const arch = (x, y, w, h) => `M${x},${y + h} L${x},${y + w * 0.55} Q${x},${y} ${x + w / 2},${y - w * 0.12} Q${x + w},${y} ${x + w},${y + w * 0.55} L${x + w},${y + h} Z`;

function interior(file, { wall, floor, accent, table = "round", art = false, w = 1920, h = 1200 }) {
  const defs = `
    <linearGradient id="light" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.white}" stop-opacity=".55"/><stop offset=".6" stop-color="${C.white}" stop-opacity="0"/></linearGradient>
    <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${wall}"/><stop offset="1" stop-color="${C.sandDeep}"/></linearGradient>
    ${zelligePattern("z", 46, [accent, C.ivory, C.gold, C.forest])}
    ${zelligePattern("floor", 120, [C.sandDeep, C.sand, C.terracotta, floor])}`;
  const tY = h * 0.7;
  const tableSvg = table === "round"
    ? `<ellipse cx="${w * 0.5}" cy="${tY}" rx="${w * 0.17}" ry="${h * 0.06}" fill="url(#z)" stroke="${C.charcoal}" stroke-width="6"/><rect x="${w * 0.49}" y="${tY + h * 0.05}" width="${w * 0.02}" height="${h * 0.16}" fill="${C.charcoal}"/><ellipse cx="${w * 0.5}" cy="${tY + h * 0.215}" rx="${w * 0.07}" ry="${h * 0.015}" fill="${C.charcoal}"/>`
    : `<polygon points="${w * 0.28},${tY} ${w * 0.72},${tY} ${w * 0.78},${tY + h * 0.08} ${w * 0.22},${tY + h * 0.08}" fill="url(#z)" stroke="${C.charcoal}" stroke-width="6"/><rect x="${w * 0.25}" y="${tY + h * 0.08}" width="${w * 0.015}" height="${h * 0.15}" fill="${C.charcoal}"/><rect x="${w * 0.735}" y="${tY + h * 0.08}" width="${w * 0.015}" height="${h * 0.15}" fill="${C.charcoal}"/>`;
  const artSvg = art ? `<rect x="${w * 0.62}" y="${h * 0.2}" width="${w * 0.16}" height="${h * 0.26}" fill="${C.ivory}" stroke="${C.gold}" stroke-width="10"/><circle cx="${w * 0.7}" cy="${h * 0.3}" r="${h * 0.06}" fill="${C.terracotta}"/><rect x="${w * 0.64}" y="${h * 0.36}" width="${w * 0.12}" height="${h * 0.06}" fill="${C.forest}"/>` : "";
  const body = `
    <rect width="${w}" height="${h}" fill="url(#wall)"/>
    <path d="${arch(w * 0.12, h * 0.16, w * 0.22, h * 0.5)}" fill="${C.forest}" opacity=".9"/>
    <path d="${arch(w * 0.135, h * 0.2, w * 0.19, h * 0.46)}" fill="${C.sand}"/>
    <path d="${arch(w * 0.135, h * 0.2, w * 0.19, h * 0.46)}" fill="url(#light)"/>
    ${artSvg}
    <rect y="${h * 0.66}" width="${w}" height="${h * 0.34}" fill="url(#floor)" opacity=".85"/>
    <rect y="${h * 0.655}" width="${w}" height="${h * 0.012}" fill="${C.gold}" opacity=".6"/>
    <path d="M0,0 L${w * 0.55},0 L${w * 0.2},${h} L0,${h} Z" fill="url(#light)" opacity=".5"/>
    <rect x="${w * 0.78}" y="${h * 0.5}" width="${w * 0.14}" height="${h * 0.2}" rx="20" fill="${C.terracotta}"/>
    <rect x="${w * 0.77}" y="${h * 0.46}" width="${w * 0.16}" height="${h * 0.07}" rx="24" fill="${C.sandDeep}"/>
    ${tableSvg}`;
  writeFileSync(join(OUT, file), svg(w, h, defs, body));
}

function patternTile(file, colors, w = 1200, h = 1500, size = 150) {
  writeFileSync(join(OUT, file), svg(w, h, zelligePattern("p", size, colors), `<rect width="${w}" height="${h}" fill="url(#p)"/>`));
}

function canvasArt(file, palette, variant, w = 1200, h = 1500) {
  const [bg, a, b, c] = palette;
  const shapes = {
    abstract: `<circle cx="${w * 0.38}" cy="${h * 0.38}" r="${w * 0.22}" fill="${a}"/><rect x="${w * 0.45}" y="${h * 0.48}" width="${w * 0.38}" height="${h * 0.3}" fill="${b}" opacity=".9"/><path d="M${w * 0.15},${h * 0.85} Q${w * 0.5},${h * 0.55} ${w * 0.85},${h * 0.85}" stroke="${c}" stroke-width="${w * 0.025}" fill="none"/>`,
    medina: `<path d="${arch(w * 0.2, h * 0.3, w * 0.25, h * 0.55)}" fill="${a}"/><path d="${arch(w * 0.52, h * 0.22, w * 0.28, h * 0.63)}" fill="${b}"/><rect y="${h * 0.82}" width="${w}" height="${h * 0.18}" fill="${c}"/><circle cx="${w * 0.78}" cy="${h * 0.14}" r="${w * 0.06}" fill="${C.gold}"/>`,
    desert: `<rect width="${w}" height="${h * 0.55}" fill="${a}"/><path d="M0,${h * 0.62} Q${w * 0.3},${h * 0.45} ${w * 0.6},${h * 0.6} T${w},${h * 0.55} L${w},${h} L0,${h} Z" fill="${b}"/><path d="M0,${h * 0.78} Q${w * 0.4},${h * 0.65} ${w},${h * 0.8} L${w},${h} L0,${h} Z" fill="${c}"/><circle cx="${w * 0.7}" cy="${h * 0.28}" r="${w * 0.09}" fill="${C.ivory}" opacity=".85"/>`,
  }[variant];
  const m = w * 0.06;
  writeFileSync(join(OUT, file), svg(w, h, "", `<rect width="${w}" height="${h}" fill="${C.sand}"/><rect x="${m}" y="${m}" width="${w - 2 * m}" height="${h - 2 * m}" fill="${C.charcoal}"/><g transform="translate(${m * 1.5},${m * 1.5}) scale(${(w - 3 * m) / w},${(h - 3 * m) / h})"><rect width="${w}" height="${h}" fill="${bg}"/>${shapes}</g>`));
}

function tableTop(file, colors, shape = "round", w = 1200, h = 1500) {
  const defs = zelligePattern("t", 70, colors);
  const top = shape === "round"
    ? `<circle cx="${w / 2}" cy="${h * 0.45}" r="${w * 0.36}" fill="url(#t)" stroke="${C.charcoal}" stroke-width="18"/>`
    : `<rect x="${w * 0.12}" y="${h * 0.2}" width="${w * 0.76}" height="${h * 0.5}" fill="url(#t)" stroke="${C.charcoal}" stroke-width="18"/>`;
  writeFileSync(join(OUT, "products", file), svg(w, h, defs, `<rect width="${w}" height="${h}" fill="${C.ivory}"/><ellipse cx="${w / 2}" cy="${h * 0.9}" rx="${w * 0.32}" ry="${h * 0.025}" fill="${C.sandDeep}"/>${top}`));
}

// Homepage & about
interior("hero-interior.svg", { wall: C.sand, floor: C.ivory, accent: C.teal, table: "round", art: true });
interior("collection-tables.svg", { wall: C.sand, floor: C.ivory, accent: C.cobalt, table: "rect", w: 1200, h: 1500 });
canvasArt("collection-art.svg", [C.ivory, C.terracotta, C.forest, C.gold], "medina");
patternTile("craft-zellige.svg", [C.teal, C.ivory, C.gold, C.forest]);
interior("lifestyle-1.svg", { wall: C.ivory, floor: C.sand, accent: C.forest, table: "round", w: 1200, h: 1500 });
interior("lifestyle-2.svg", { wall: C.sand, floor: C.ivory, accent: C.terracotta, table: "rect", art: true, w: 1200, h: 1500 });
interior("lifestyle-3.svg", { wall: C.sandDeep, floor: C.ivory, accent: C.cobalt, table: "rect", w: 1200, h: 1500 });
interior("about-hero.svg", { wall: C.sand, floor: C.ivory, accent: C.forest, table: "round", art: true });
patternTile("social-1.svg", [C.cobalt, C.ivory, C.gold, C.teal], 1080, 1080, 135);
canvasArt("social-2.svg", [C.sand, C.forest, C.terracotta, C.gold], "abstract", 1080, 1080);
interior("social-3.svg", { wall: C.ivory, floor: C.sand, accent: C.terracotta, table: "round", w: 1080, h: 1080 });
patternTile("social-4.svg", [C.terracotta, C.ivory, C.forest, C.sand], 1080, 1080, 180);
patternTile("social-5.svg", [C.gold, C.charcoal, C.ivory, C.forest], 1080, 1080, 120);
canvasArt("social-6.svg", [C.ivory, C.gold, C.teal, C.terracotta], "desert", 1080, 1080);

// Demo product images
tableTop("zellige-round-green.svg", [C.forest, C.ivory, C.gold, C.teal]);
tableTop("zellige-round-blue.svg", [C.cobalt, C.ivory, C.gold, C.teal]);
tableTop("mosaic-coffee-terracotta.svg", [C.terracotta, C.ivory, C.forest, C.sand], "rect");
tableTop("dining-cedar-zellige.svg", [C.teal, C.sand, C.terracotta, C.ivory], "rect");
tableTop("brass-tray.svg", [C.gold, C.charcoal, C.ivory, C.gold]);
canvasArt("products/art-medina.svg", [C.ivory, C.terracotta, C.forest, C.gold], "medina");
canvasArt("products/art-desert.svg", [C.sand, C.terracotta, C.gold, C.forest], "desert");
canvasArt("products/art-abstract.svg", [C.ivory, C.cobalt, C.terracotta, C.gold], "abstract");
canvasArt("products/art-abstract-2.svg", [C.sand, C.forest, C.gold, C.terracotta], "abstract");
console.log("Demo artwork written to public/demo");
