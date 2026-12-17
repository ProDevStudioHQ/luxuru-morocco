"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { useShop } from "./ShopProvider";

type Theme = "light" | "dark";
const KEY = "lm-theme";

/** Applies a theme to <html> and remembers the visitor's explicit choice. */
function apply(theme: Theme) {
  const root = document.documentElement;
  root.classList.add("theme-switching");
  root.classList.toggle("dark", theme === "dark");
  // Let the browser paint without transitions, then restore them.
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("theme-switching")));
}

/**
 * Sun / moon switch. The initial theme is set before paint by the inline script in [locale]/layout.tsx
 * (saved choice, otherwise the operating-system setting), so there is no flash.
 */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const { dict } = useShop();
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    // Read what the pre-paint script decided (external DOM state, read once on mount).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTheme(document.documentElement.classList.contains("dark") ? "dark" : "light");
    // Follow the OS setting live until the visitor picks a theme themselves.
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e: MediaQueryListEvent) => {
      if (localStorage.getItem(KEY)) return;
      const t: Theme = e.matches ? "dark" : "light";
      apply(t); setTheme(t);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const next: Theme = theme === "dark" ? "light" : "dark";
  const label = next === "dark" ? dict.nav.themeDark : dict.nav.themeLight;
  return (
    <button
      type="button"
      className={`relative inline-flex size-11 items-center justify-center overflow-hidden rounded-full transition-colors hover:bg-white/12 ${className}`}
      aria-label={label} title={label}
      onClick={() => { apply(next); setTheme(next); try { localStorage.setItem(KEY, next); } catch {} }}
    >
      <Icon name="sun" size={19} className={`absolute transition-all duration-500 ${theme === "dark" ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-50 opacity-0"}`} />
      <Icon name="moon" size={19} className={`absolute transition-all duration-500 ${theme === "dark" ? "rotate-90 scale-50 opacity-0" : "rotate-0 scale-100 opacity-100"}`} />
    </button>
  );
}

/** Inline, render-blocking script: sets html.dark + html.js before first paint. Kept tiny on purpose. */
export const themeScript = `(function(){try{var d=document.documentElement,s=localStorage.getItem("${KEY}");var dark=s?s==="dark":matchMedia("(prefers-color-scheme: dark)").matches;if(dark)d.classList.add("dark");d.classList.add("js")}catch(e){document.documentElement.classList.add("js")}})()`;
