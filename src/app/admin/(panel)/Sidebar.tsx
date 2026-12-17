"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ADMIN_NAV } from "./nav";

export function Sidebar({ brand, badges }: { brand: string; badges: Record<string, number> }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const active = (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));
  return (
    <>
      <div className="sticky top-0 z-30 flex items-center justify-between bg-primary px-5 py-3 text-ivory lg:hidden">
        <span className="brandmark text-sm text-ivory">{brand}</span>
        <button className="min-h-11 px-3 text-sm" aria-expanded={open} aria-controls="admin-nav" onClick={() => setOpen((o) => !o)}>{open ? "Close" : "Menu"}</button>
      </div>
      <aside id="admin-nav" className={`${open ? "block" : "hidden"} bg-primary text-ivory lg:sticky lg:top-0 lg:block lg:h-screen lg:w-60 lg:shrink-0 lg:overflow-y-auto`}>
        <div className="hidden px-6 pt-7 pb-5 lg:block"><p className="brandmark text-sm text-ivory">{brand}</p><p className="mt-1 text-[11px] uppercase tracking-[0.18em] text-ivory/60">Control center</p></div>
        <nav aria-label="Admin" className="pb-6">
          <ul>
            {ADMIN_NAV.map(([href, label]) => (
              <li key={href}>
                <Link href={href} onClick={() => setOpen(false)} aria-current={active(href) ? "page" : undefined}
                  className={`flex min-h-10 items-center justify-between px-6 text-sm transition-colors ${active(href) ? "bg-ivory/10 text-white" : "text-ivory/75 hover:bg-ivory/5 hover:text-white"}`}>
                  {label}{badges[href] ? <span className="rounded-full bg-accent px-2 text-[11px] text-white">{badges[href]}</span> : null}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
    </>
  );
}
