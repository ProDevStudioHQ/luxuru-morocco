/**
 * Minimal typographic logo: the first word of the store name large, the rest small underneath.
 * Used when no logo image is uploaded.
 */
export function Wordmark({ name, large = false }: { name: string; large?: boolean }) {
  const [first = "", ...others] = name.split(/\s+/).filter(Boolean);
  const rest = others.join(" ");
  // Arabic letters are joined: never space them out.
  const spaced = !/\p{Script=Arabic}/u.test(name);
  return (
    <span dir={spaced ? "ltr" : "rtl"} className="inline-flex flex-col items-center whitespace-nowrap uppercase leading-none">
      <span className={`${spaced ? "[font-family:var(--font-serif)]" : "font-serif"} font-medium ${large ? "text-[2rem]" : "text-[1.125rem] sm:text-[1.5rem]"} ${spaced ? "-me-[0.12em] tracking-[0.12em] sm:-me-[0.16em] sm:tracking-[0.16em]" : ""}`}>{first}</span>
      {rest && <span className={`${spaced ? "[font-family:var(--font-body)]" : ""} font-medium text-white/85 ${large ? "mt-2.5 text-[0.75rem]" : "mt-1.5 text-[0.625rem] sm:text-[0.6875rem]"} ${spaced ? "-me-[0.1em] tracking-[0.1em] sm:-me-[0.2em] sm:tracking-[0.2em]" : ""}`}>{rest}</span>}
    </span>
  );
}
