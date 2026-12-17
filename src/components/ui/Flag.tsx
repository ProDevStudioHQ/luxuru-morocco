import type { ReactNode } from "react";

/**
 * Small inline SVG flags (3:2, drawn simplified for 16–32px use) — no images, no dependency, and they render on every OS
 * (Windows does not draw flag emoji). Used by the language & currency pickers.
 */

/** 5-point star polygon centred on (cx, cy). */
function star(cx: number, cy: number, r: number, fill = "#fff") {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 ? r * 0.42 : r;
    return `${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`;
  }).join(" ");
  return <polygon points={pts} fill={fill} />;
}

const unionJack = (
  <>
    <rect width="30" height="20" fill="#012169" />
    <path d="M0 0 30 20M30 0 0 20" stroke="#fff" strokeWidth="4" />
    <path d="M0 0 30 20M30 0 0 20" stroke="#C8102E" strokeWidth="1.4" />
    <path d="M15 0v20M0 10h30" stroke="#fff" strokeWidth="6" />
    <path d="M15 0v20M0 10h30" stroke="#C8102E" strokeWidth="3.4" />
  </>
);

const pentagram = (() => {
  const p = [0, 2, 4, 1, 3].map((k) => {
    const a = (Math.PI * 2 * k) / 5 - Math.PI / 2;
    return `${(15 + 5.2 * Math.cos(a)).toFixed(2)},${(10.4 + 5.2 * Math.sin(a)).toFixed(2)}`;
  });
  return <polygon points={p.join(" ")} fill="none" stroke="#006233" strokeWidth="0.9" strokeLinejoin="round" />;
})();

const FLAGS: Record<string, ReactNode> = {
  GB: unionJack,
  FR: (<><rect width="10" height="20" fill="#0055A4" /><rect x="10" width="10" height="20" fill="#fff" /><rect x="20" width="10" height="20" fill="#EF4135" /></>),
  MA: (<><rect width="30" height="20" fill="#C1272D" />{pentagram}</>),
  US: (
    <>
      <rect width="30" height="20" fill="#B22234" />
      {Array.from({ length: 6 }, (_, i) => <rect key={i} y={(20 / 13) * (2 * i + 1)} width="30" height={20 / 13} fill="#fff" />)}
      <rect width="13" height={(20 / 13) * 7} fill="#3C3B6E" />
      {[[2.2, 2.2], [6.5, 2.2], [10.8, 2.2], [4.3, 5.4], [8.6, 5.4], [2.2, 8.6], [6.5, 8.6], [10.8, 8.6]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="0.75" fill="#fff" />)}
    </>
  ),
  EU: (
    <>
      <rect width="30" height="20" fill="#003399" />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (Math.PI * 2 * i) / 12;
        return <g key={i}>{star(15 + 6 * Math.sin(a), 10 - 6 * Math.cos(a), 1.15, "#FFCC00")}</g>;
      })}
    </>
  ),
  CH: (<><rect width="30" height="20" fill="#DA291C" /><rect x="13" y="4" width="4" height="12" fill="#fff" /><rect x="9" y="8" width="12" height="4" fill="#fff" /></>),
  JP: (<><rect width="30" height="20" fill="#fff" /><circle cx="15" cy="10" r="6" fill="#BC002D" /></>),
  CA: (
    <>
      <rect width="30" height="20" fill="#fff" /><rect width="7.5" height="20" fill="#D80621" /><rect x="22.5" width="7.5" height="20" fill="#D80621" />
      <polygon fill="#D80621" points="15,3.6 16.2,6.2 17.7,5.6 17.1,9 19.6,7.4 19.1,9.6 20.6,10.1 18,12.1 18.5,13.2 15.4,12.7 15.5,16 14.5,16 14.6,12.7 11.5,13.2 12,12.1 9.4,10.1 10.9,9.6 10.4,7.4 12.9,9 12.3,5.6 13.8,6.2" />
    </>
  ),
  AU: (
    <>
      <rect width="30" height="20" fill="#012169" />
      <svg width="15" height="10" viewBox="0 0 30 20">{unionJack}</svg>
      {star(7.5, 15, 2.4)}
      {star(22.5, 16.2, 1.3)}{star(22.5, 4.2, 1.3)}{star(18.6, 8.6, 1.3)}{star(26, 7.6, 1.3)}{star(24, 11.2, 0.8)}
    </>
  ),
  AE: (<><rect width="30" height="20" fill="#000" /><rect width="30" height="13.33" fill="#fff" /><rect width="30" height="6.67" fill="#00732F" /><rect width="8" height="20" fill="#FF0000" /></>),
  SA: (
    <>
      <rect width="30" height="20" fill="#006C35" />
      <path d="M8 7.2c2 .8 3.6-.9 5.2 0s3.4-.8 5 0 2.6-.6 3.8 0M8.6 9.6c1.8.6 3.2-.6 4.8 0s3-.7 4.6 0 2.4-.5 3.4 0" stroke="#fff" strokeWidth="0.9" fill="none" strokeLinecap="round" />
      <path d="M8.5 13.4h12.5" stroke="#fff" strokeWidth="1" strokeLinecap="round" /><path d="M21 12.6v1.6" stroke="#fff" strokeWidth="0.8" />
    </>
  ),
};

/** Language → flag shown next to it. Arabic uses Morocco's flag: the store is Moroccan. */
export const LOCALE_FLAG: Record<string, string> = { en: "GB", fr: "FR", ar: "MA" };
/** Currency → issuing country (EUR → European Union). Unknown codes fall back to the currency symbol. */
export const CURRENCY_FLAG: Record<string, string> = {
  USD: "US", EUR: "EU", GBP: "GB", MAD: "MA", CAD: "CA", CHF: "CH", AED: "AE", SAR: "SA", AUD: "AU", JPY: "JP",
};

export function hasFlag(code: string | undefined): code is string {
  return !!code && code in FLAGS;
}

/** A rounded flag; decorative (the picker shows the language/currency name next to it). */
export function Flag({ code, className = "h-4 w-6" }: { code: string; className?: string }) {
  const f = FLAGS[code];
  if (!f) return null;
  return (
    <svg viewBox="0 0 30 20" className={`shrink-0 overflow-hidden rounded-[3px] shadow-[0_0_0_1px_rgb(0_0_0/0.12)] ${className}`} aria-hidden focusable="false">
      {f}
    </svg>
  );
}
