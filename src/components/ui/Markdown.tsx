import { Fragment, type ReactNode } from "react";

/**
 * Safe "markdown-lite" renderer for CMS content: headings, paragraphs, lists, bold,
 * italics and links. No raw HTML is ever rendered (XSS-safe by construction).
 */
const safeHref = (u: string) => (/^(https?:\/\/|\/|mailto:|tel:|#)/i.test(u) ? u : "#");

function inline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|_[^_]+_|\[[^\]]+\]\([^)\s]+\))/g;
  let last = 0, m: RegExpExecArray | null, i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const tok = m[0];
    const k = `${keyBase}-${i++}`;
    if (tok.startsWith("**")) out.push(<strong key={k}>{tok.slice(2, -2)}</strong>);
    else if (tok.startsWith("_")) out.push(<em key={k}>{tok.slice(1, -1)}</em>);
    else {
      const [, label, href] = tok.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/)!;
      const ext = /^https?:/i.test(href);
      out.push(<a key={k} href={safeHref(href)} className="link" {...(ext ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{label}</a>);
    }
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({ source, className = "" }: { source: string; className?: string }) {
  const blocks = source.replace(/\r\n/g, "\n").split(/\n{2,}/);
  return (
    <div className={`prose-lm ${className}`}>
      {blocks.map((b, bi) => {
        const t = b.trim();
        if (!t) return null;
        const h = t.match(/^(#{1,3})\s+(.*)$/);
        if (h) {
          const Tag = (["h2", "h3", "h4"] as const)[h[1].length - 1];
          return <Tag key={bi}>{inline(h[2], `h${bi}`)}</Tag>;
        }
        const lines = t.split("\n");
        if (lines.every((l) => /^\s*[-*]\s+/.test(l))) return <ul key={bi}>{lines.map((l, li) => <li key={li}>{inline(l.replace(/^\s*[-*]\s+/, ""), `l${bi}-${li}`)}</li>)}</ul>;
        if (lines.every((l) => /^\s*\d+\.\s+/.test(l))) return <ol key={bi}>{lines.map((l, li) => <li key={li}>{inline(l.replace(/^\s*\d+\.\s+/, ""), `o${bi}-${li}`)}</li>)}</ol>;
        return <p key={bi}>{lines.map((l, li) => <Fragment key={li}>{li > 0 && <br />}{inline(l, `p${bi}-${li}`)}</Fragment>)}</p>;
      })}
    </div>
  );
}
