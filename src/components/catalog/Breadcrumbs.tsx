import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { JsonLd, breadcrumbLd } from "@/lib/seo";

export function Breadcrumbs({ items }: { items: { name: string; href: string }[] }) {
  return (
    <>
      <JsonLd data={breadcrumbLd(items.map((i) => ({ name: i.name, url: i.href })))} />
      <nav aria-label="Breadcrumb" className="text-xs text-muted">
        <ol className="flex flex-wrap items-center gap-1.5">
          {items.map((it, i) => (
            <li key={it.href} className="flex items-center gap-1.5">
              {i > 0 && <Icon name="chevronRight" size={12} className="flip-rtl" />}
              {i === items.length - 1 ? <span aria-current="page" className="text-ink">{it.name}</span> : <Link href={it.href} className="link-quiet">{it.name}</Link>}
            </li>
          ))}
        </ol>
      </nav>
    </>
  );
}
